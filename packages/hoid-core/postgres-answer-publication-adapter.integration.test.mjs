import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { createPostgresAnswerPublicationPort } from "./postgres-answer-publication-adapter.mjs";

test("real PostgreSQL migration, idempotent retry and concurrent progress update fail closed", async t => {
  const connectionString = process.env.HOID_PG_URL;
  assert.ok(connectionString, "HOID_PG_URL is required");
  const pool = new Pool({ connectionString, max: 4 });
  t.after(() => pool.end());

  const migration = await readFile(new URL("../../migrations/hoid/001_answer_publication.sql", import.meta.url), "utf8");
  await pool.query(migration);

  const subjectId = `hoid-ci-${process.env.GITHUB_RUN_ID ?? "local"}-${process.env.GITHUB_RUN_ATTEMPT ?? "1"}`;
  const workId = "mistborn-final-empire";
  const editionId = "es-en-ci";
  await pool.query("DELETE FROM hoid_published_answers WHERE subject_id = $1", [subjectId]);
  await pool.query("DELETE FROM hoid_reader_progress WHERE subject_id = $1", [subjectId]);
  await pool.query(
    "INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order, authorized) VALUES ($1, $2, $3, 'r1', 4, TRUE)",
    [subjectId, workId, editionId]
  );

  const port = createPostgresAnswerPublicationPort({ pool, subjectId, workId, editionId });
  const firstAnswerId = await port.run(async tx => {
    const snapshot = await tx.readAuthorizationSnapshot();
    assert.equal(snapshot.revision, "r1");
    return tx.insertPublishedAnswer({
      idempotencyKey: "hoid-ci-success-0001",
      workId,
      editionId,
      progressRevision: snapshot.revision,
      answer: { citations: [{ evidenceId: "synthetic-evidence-1", unitOrder: 3 }] }
    });
  });
  const retryAnswerId = await port.run(async tx => {
    const snapshot = await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer({
      idempotencyKey: "hoid-ci-success-0001",
      workId,
      editionId,
      progressRevision: snapshot.revision,
      answer: { citations: [{ evidenceId: "synthetic-evidence-1", unitOrder: 3 }] }
    });
  });
  assert.equal(retryAnswerId, firstAnswerId);
  const saved = await pool.query(
    "SELECT id, progress_revision, payload FROM hoid_published_answers WHERE subject_id = $1 AND idempotency_key = $2",
    [subjectId, "hoid-ci-success-0001"]
  );
  assert.equal(saved.rows.length, 1);
  assert.equal(saved.rows[0].progress_revision, "r1");

  // Hold the progress row in a competing transaction, advance its revision,
  // then start publication. The adapter must wait or receive SQLSTATE 40001;
  // it must never commit a publication against the stale r1 snapshot.
  const updater = await pool.connect();
  try {
    await updater.query("BEGIN");
    await updater.query(
      "SELECT revision FROM hoid_reader_progress WHERE subject_id = $1 AND work_id = $2 AND edition_id = $3 FOR UPDATE",
      [subjectId, workId, editionId]
    );
    await updater.query(
      "UPDATE hoid_reader_progress SET revision = 'r2', max_unit_order = 5 WHERE subject_id = $1 AND work_id = $2 AND edition_id = $3",
      [subjectId, workId, editionId]
    );

    const stalePublication = port.run(async tx => {
      const snapshot = await tx.readAuthorizationSnapshot();
      assert.equal(snapshot.revision, "r2");
      await tx.insertPublishedAnswer({
        idempotencyKey: "hoid-ci-stale-0001",
        workId,
        editionId,
        progressRevision: "r1",
        answer: { citations: [{ evidenceId: "synthetic-evidence-2", unitOrder: 4 }] }
      });
    });
    await updater.query("COMMIT");
    await assert.rejects(() => stalePublication);
  } finally {
    try { await updater.query("ROLLBACK"); } catch {}
    updater.release();
  }

  const staleSaved = await pool.query(
    "SELECT id FROM hoid_published_answers WHERE subject_id = $1 AND idempotency_key = $2",
    [subjectId, "hoid-ci-stale-0001"]
  );
  assert.equal(staleSaved.rows.length, 0);
});
