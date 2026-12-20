import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";

test("PostgreSQL RLS isolates progress and published answers by login-bound subject", async t => {
  const connectionString = process.env.HOID_PG_URL;
  assert.ok(connectionString, "HOID_PG_URL is required");
  const pool = new Pool({ connectionString, max: 2 });
  t.after(() => pool.end());

  const admin = await pool.connect();
  const roleA = "hoid_rls_reader_a";
  const roleB = "hoid_rls_reader_b";
  try {
    await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_a");
    await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_b");
    await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_unbound");
    await admin.query("CREATE ROLE hoid_rls_reader_a NOLOGIN");
    await admin.query("CREATE ROLE hoid_rls_reader_b NOLOGIN");
    await admin.query("CREATE ROLE hoid_rls_reader_unbound NOLOGIN");

    await admin.query("CREATE TABLE IF NOT EXISTS hoid_reader_progress (subject_id TEXT NOT NULL, work_id TEXT NOT NULL, edition_id TEXT NOT NULL, revision TEXT NOT NULL, max_unit_order INTEGER NOT NULL CHECK (max_unit_order >= 0), authorized BOOLEAN NOT NULL DEFAULT TRUE, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), CONSTRAINT hoid_reader_progress_scope_pk PRIMARY KEY (subject_id, work_id, edition_id))");
    await admin.query("CREATE TABLE IF NOT EXISTS hoid_published_answers (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, subject_id TEXT NOT NULL, idempotency_key TEXT NOT NULL, work_id TEXT NOT NULL, edition_id TEXT NOT NULL, progress_revision TEXT NOT NULL, payload JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), CONSTRAINT hoid_published_answers_subject_idempotency_unique UNIQUE (subject_id, idempotency_key), CONSTRAINT hoid_published_answers_progress_scope_fk FOREIGN KEY (subject_id, work_id, edition_id) REFERENCES hoid_reader_progress (subject_id, work_id, edition_id) ON DELETE RESTRICT)");

    await admin.query(await import("node:fs/promises").then(m => m.readFile(new URL("../../migrations/hoid/002_reader_row_level_security.sql", import.meta.url), "utf8")));
    await admin.query("GRANT SELECT, INSERT, UPDATE ON hoid_reader_progress TO hoid_rls_reader_a, hoid_rls_reader_b, hoid_rls_reader_unbound");
    await admin.query("GRANT SELECT, INSERT ON hoid_published_answers TO hoid_rls_reader_a, hoid_rls_reader_b, hoid_rls_reader_unbound");
    await admin.query("GRANT USAGE, SELECT ON SEQUENCE hoid_published_answers_id_seq TO hoid_rls_reader_a, hoid_rls_reader_b");
    await admin.query("INSERT INTO hoid_principal_bindings (login_role, subject_id) VALUES ($1, $2), ($3, $4) ON CONFLICT (login_role) DO UPDATE SET subject_id = EXCLUDED.subject_id", [roleA, "reader-a", roleB, "reader-b"]);
    await admin.query("DELETE FROM hoid_published_answers WHERE subject_id IN ('reader-a', 'reader-b')");
    await admin.query("DELETE FROM hoid_reader_progress WHERE subject_id IN ('reader-a', 'reader-b')");
    await admin.query("INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order) VALUES ('reader-a', 'mistborn', 'es-a', 'a1', 4), ('reader-b', 'stormlight', 'es-b', 'b1', 9)");

    await admin.query("SET SESSION AUTHORIZATION hoid_rls_reader_a");
    const own = await admin.query("SELECT subject_id, work_id FROM hoid_reader_progress ORDER BY subject_id");
    assert.deepEqual(own.rows, [{ subject_id: "reader-a", work_id: "mistborn" }]);
    const hidden = await admin.query("UPDATE hoid_reader_progress SET max_unit_order = 99 WHERE subject_id = 'reader-b' RETURNING subject_id");
    assert.equal(hidden.rowCount, 0);
    await assert.rejects(() => admin.query("INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order) VALUES ('reader-b', 'other', 'edition', 'x1', 0)"));
    await admin.query("INSERT INTO hoid_published_answers (subject_id, idempotency_key, work_id, edition_id, progress_revision, payload) VALUES ('reader-a', 'rls-test-a', 'mistborn', 'es-a', 'a1', '{\"ok\":true}')");
    const ownAnswers = await admin.query("SELECT subject_id FROM hoid_published_answers");
    assert.deepEqual(ownAnswers.rows, [{ subject_id: "reader-a" }]);
    await assert.rejects(() => admin.query("UPDATE hoid_published_answers SET payload = '{\"tampered\":true}' WHERE idempotency_key = 'rls-test-a'"));
    await admin.query("RESET SESSION AUTHORIZATION");
    await admin.query("SET SESSION AUTHORIZATION hoid_rls_reader_b");
    const other = await admin.query("SELECT subject_id, work_id FROM hoid_reader_progress ORDER BY subject_id");
    assert.deepEqual(other.rows, [{ subject_id: "reader-b", work_id: "stormlight" }]);
    const noA = await admin.query("SELECT id FROM hoid_published_answers WHERE subject_id = 'reader-a'");
    assert.equal(noA.rowCount, 0);
    await admin.query("RESET SESSION AUTHORIZATION");
    await admin.query("SET SESSION AUTHORIZATION hoid_rls_reader_unbound");
    const unboundProgress = await admin.query("SELECT subject_id FROM hoid_reader_progress");
    assert.equal(unboundProgress.rowCount, 0);
    const unboundAnswers = await admin.query("SELECT subject_id FROM hoid_published_answers");
    assert.equal(unboundAnswers.rowCount, 0);
    await assert.rejects(() => admin.query("INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order) VALUES ('reader-a', 'mistborn', 'es-a', 'bad', 0)"));
  } finally {
    try { await admin.query("RESET SESSION AUTHORIZATION"); } catch {}
    try { await admin.query("DELETE FROM hoid_published_answers WHERE subject_id IN ('reader-a', 'reader-b')"); } catch {}
    try { await admin.query("DELETE FROM hoid_reader_progress WHERE subject_id IN ('reader-a', 'reader-b')"); } catch {}
    try { await admin.query("DELETE FROM hoid_principal_bindings WHERE login_role IN ('hoid_rls_reader_a', 'hoid_rls_reader_b')"); } catch {}
    try { await admin.query("REVOKE ALL ON hoid_reader_progress, hoid_published_answers FROM hoid_rls_reader_a, hoid_rls_reader_b, hoid_rls_reader_unbound"); } catch {}
    try { await admin.query("REVOKE ALL ON SEQUENCE hoid_published_answers_id_seq FROM hoid_rls_reader_a, hoid_rls_reader_b, hoid_rls_reader_unbound"); } catch {}
    try { await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_a"); } catch {}
    try { await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_b"); } catch {}
    try { await admin.query("DROP ROLE IF EXISTS hoid_rls_reader_unbound"); } catch {}
    admin.release();
  }
});
