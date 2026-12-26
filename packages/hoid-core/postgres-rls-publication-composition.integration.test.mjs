import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";

// This adapter is intentionally loaded from the separately pinned, unmerged
// PR #778 checkout. The test validates composition without importing it into
// this branch or claiming that either dependency is part of main.
const { createPostgresAnswerPublicationPort } = await import(
  "../../deps/hoid-pr-778/packages/hoid-core/postgres-answer-publication-adapter.mjs"
);

test("real PostgreSQL publication adapter is constrained by login-bound RLS identity", async t => {
  const adminUrl = process.env.HOID_PG_URL;
  assert.ok(adminUrl, "HOID_PG_URL is required");

  const admin = new Pool({ connectionString: adminUrl, max: 4 });
  let readerA;
  let readerB;
  let schemaReady = false;
  const roleA = "hoid_comp_reader_a";
  const roleB = "hoid_comp_reader_b";
  const subjectA = "hoid-composition-reader-a";
  const subjectB = "hoid-composition-reader-b";
  const workA = "synthetic-work-a";
  const workB = "synthetic-work-b";
  const editionA = "synthetic-edition-a";
  const editionB = "synthetic-edition-b";

  const roleUrl = (username, password) => {
    const url = new URL(adminUrl);
    url.username = username;
    url.password = password;
    return url.toString();
  };

  try {
    await admin.query("REVOKE USAGE ON SCHEMA public FROM hoid_comp_reader_a, hoid_comp_reader_b");
    await admin.query("DROP ROLE IF EXISTS hoid_comp_reader_a");
    await admin.query("DROP ROLE IF EXISTS hoid_comp_reader_b");

    const migration1 = await readFile(
      new URL("../../deps/hoid-pr-778/migrations/hoid/001_answer_publication.sql", import.meta.url),
      "utf8"
    );
    const migration2 = await readFile(
      new URL("../../deps/hoid-pr-778/migrations/hoid/002_reader_row_level_security.sql", import.meta.url),
      "utf8"
    );
    await admin.query(migration1);
    await admin.query(migration2);
    schemaReady = true;

    await admin.query("CREATE ROLE hoid_comp_reader_a LOGIN PASSWORD 'hoid-ci-reader-a'");
    await admin.query("CREATE ROLE hoid_comp_reader_b LOGIN PASSWORD 'hoid-ci-reader-b'");
    await admin.query("GRANT USAGE ON SCHEMA public TO hoid_comp_reader_a, hoid_comp_reader_b");
    await admin.query("GRANT SELECT, INSERT, UPDATE ON hoid_reader_progress TO hoid_comp_reader_a, hoid_comp_reader_b");
    // The adapter uses INSERT ... ON CONFLICT DO UPDATE, which requires
    // UPDATE privilege even when the expected path is a fresh INSERT.
    // Both roles receive table privileges so the cross-reader INSERT below
    // reaches and is denied by RLS rather than by the SQL privilege layer.
    await admin.query("GRANT SELECT, INSERT, UPDATE ON hoid_published_answers TO hoid_comp_reader_a, hoid_comp_reader_b");
    await admin.query("GRANT USAGE, SELECT ON SEQUENCE hoid_published_answers_id_seq TO hoid_comp_reader_a, hoid_comp_reader_b");
    await admin.query(
      "INSERT INTO hoid_principal_bindings (login_role, subject_id) VALUES ($1, $2), ($3, $4)",
      [roleA, subjectA, roleB, subjectB]
    );
    await admin.query(
      "INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order, authorized) VALUES ($1, $2, $3, 'a1', 4, TRUE), ($4, $5, $6, 'b1', 8, TRUE)",
      [subjectA, workA, editionA, subjectB, workB, editionB]
    );

    readerA = new Pool({ connectionString: roleUrl(roleA, "hoid-ci-reader-a"), max: 1 });
    readerB = new Pool({ connectionString: roleUrl(roleB, "hoid-ci-reader-b"), max: 1 });

    const identityA = await readerA.query("SELECT current_user AS current_user, session_user AS session_user");
    const identityB = await readerB.query("SELECT current_user AS current_user, session_user AS session_user");
    assert.deepEqual(identityA.rows[0], { current_user: roleA, session_user: roleA });
    assert.deepEqual(identityB.rows[0], { current_user: roleB, session_user: roleB });

    const roles = await admin.query(
      "SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = ANY($1::name[]) ORDER BY rolname",
      [[roleA, roleB]]
    );
    assert.deepEqual(roles.rows, [
      { rolname: roleA, rolsuper: false, rolbypassrls: false },
      { rolname: roleB, rolsuper: false, rolbypassrls: false }
    ]);

    const publisherA = createPostgresAnswerPublicationPort({
      pool: readerA, subjectId: subjectA, workId: workA, editionId: editionA
    });
    const answerId = await publisherA.run(async tx => {
      const snapshot = await tx.readAuthorizationSnapshot();
      assert.equal(snapshot.revision, "a1");
      assert.equal(snapshot.maxUnitOrder, 4);
      return tx.insertPublishedAnswer({
        idempotencyKey: "hoid-rls-composition-a-0001",
        workId: workA,
        editionId: editionA,
        progressRevision: snapshot.revision,
        answer: { citations: [{ evidenceId: "synthetic-evidence-a", unitOrder: 3 }] }
      });
    });
    assert.ok(answerId !== undefined && answerId !== null);

    const readerBVisibleAnswers = await readerB.query(
      "SELECT subject_id, idempotency_key FROM hoid_published_answers"
    );
    assert.deepEqual(readerBVisibleAnswers.rows, []);

    const readerBVisibleProgress = await readerB.query(
      "SELECT subject_id, work_id, edition_id FROM hoid_reader_progress ORDER BY subject_id"
    );
    assert.deepEqual(readerBVisibleProgress.rows, [{
      subject_id: subjectB, work_id: workB, edition_id: editionB
    }]);

    // Simulate a composition bug: server code supplies reader A's subject
    // while the actual database login is reader B. RLS must fail closed.
    const misboundPublisher = createPostgresAnswerPublicationPort({
      pool: readerB, subjectId: subjectA, workId: workA, editionId: editionA
    });
    await assert.rejects(
      () => misboundPublisher.run(tx => tx.readAuthorizationSnapshot()),
      /Reader progress row not found/
    );

    await assert.rejects(() => readerB.query(
      "INSERT INTO hoid_published_answers (subject_id, idempotency_key, work_id, edition_id, progress_revision, payload) VALUES ($1, $2, $3, $4, $5, $6::jsonb)",
      [subjectA, "hoid-rls-spoof-0001", workA, editionA, "a1", JSON.stringify({ citations: [] })]
    ));

    const readerAStillOwnsAnswer = await readerA.query(
      "SELECT subject_id, progress_revision FROM hoid_published_answers WHERE idempotency_key = $1",
      ["hoid-rls-composition-a-0001"]
    );
    assert.deepEqual(readerAStillOwnsAnswer.rows, [{
      subject_id: subjectA, progress_revision: "a1"
    }]);

    t.diagnostic("Validated adapter publication under the matching login-bound RLS subject and denial under a mismatched subject.");
  } finally {
    await readerA?.end();
    await readerB?.end();
    try {
      if (schemaReady) {
      await admin.query("DELETE FROM hoid_published_answers WHERE subject_id = ANY($1::text[])", [[subjectA, subjectB]]);
      await admin.query("DELETE FROM hoid_reader_progress WHERE subject_id = ANY($1::text[])", [[subjectA, subjectB]]);
      await admin.query("DELETE FROM hoid_principal_bindings WHERE login_role = ANY($1::name[])", [[roleA, roleB]]);
      await admin.query("REVOKE ALL ON hoid_reader_progress, hoid_published_answers FROM hoid_comp_reader_a, hoid_comp_reader_b");
      await admin.query("REVOKE ALL ON SEQUENCE hoid_published_answers_id_seq FROM hoid_comp_reader_a, hoid_comp_reader_b");
      await admin.query("REVOKE USAGE ON SCHEMA public FROM hoid_comp_reader_a, hoid_comp_reader_b");
      await admin.query("DROP ROLE IF EXISTS hoid_comp_reader_a");
      await admin.query("DROP ROLE IF EXISTS hoid_comp_reader_b");
      }
    } finally {
      await admin.end();
    }
  }
});
