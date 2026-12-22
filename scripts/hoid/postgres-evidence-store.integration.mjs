import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { createPostgresEvidenceStore } from "../../packages/hoid-core/postgres-evidence-store.mjs";

const connectionString = process.env.HOID_TEST_DATABASE_URL;
if (!connectionString) throw new Error("HOID_TEST_DATABASE_URL is required");

const admin = new Pool({ connectionString });
const runtimePassword = "hoid-runtime-ci-only";
let runtime;
try {
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_source_handles CASCADE");
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_index_revisions CASCADE");
  await admin.query("DROP ROLE IF EXISTS hoid_it_runtime");
  await admin.query("CREATE ROLE hoid_it_runtime LOGIN PASSWORD $1", [runtimePassword]);

  const migration = await readFile("migrations/hoid/001_opaque_evidence_handles.sql", "utf8");
  await admin.query(migration);
  await admin.query("GRANT USAGE ON SCHEMA public TO hoid_it_runtime");
  await admin.query("GRANT SELECT ON hoid_evidence_index_revisions, hoid_evidence_source_handles TO hoid_it_runtime");
  await admin.query(
    "INSERT INTO hoid_evidence_index_revisions(reader_id,work_id,edition_id,source_id,index_revision) VALUES ($1,$2,$3,$4,$5),($6,$2,$3,$4,$5)",
    ["reader-a", "work-a", "edition-a", "source-a", "rev-1", "reader-b"]
  );
  await admin.query(
    "INSERT INTO hoid_evidence_source_handles(reader_id,work_id,edition_id,source_id,evidence_handle) VALUES ($1,$2,$3,$4,$5),($6,$2,$3,$4,$7)",
    ["reader-a", "work-a", "edition-a", "source-a", "handle-a", "reader-b", "handle-b"]
  );

  const adminConfig = new URL(connectionString);
  runtime = new Pool({
    connectionString,
    user: decodeURIComponent(adminConfig.username),
    password: runtimePassword,
    max: 2
  });
  const store = createPostgresEvidenceStore(runtime);
  const scope = readerId => ({
    readerId, workId: "work-a", sourceId: "source-a",
    editionId: "edition-a", expectedRevision: "rev-1"
  });

  test("live RLS returns only the current reader's opaque handles", async () => {
    assert.deepEqual(await store.readSourceHandles(scope("reader-a")), {
      revision: "rev-1", handles: ["handle-a"]
    });
    assert.deepEqual(await store.readSourceHandles(scope("reader-b")), {
      revision: "rev-1", handles: ["handle-b"]
    });
  });

  test("RLS denies rows when transaction-local reader/work scope is absent", async () => {
    const result = await runtime.query("SELECT evidence_handle FROM hoid_evidence_source_handles");
    assert.deepEqual(result.rows, []);
  });

  test("live adapter rejects a stale expected revision and rolls back", async () => {
    await assert.rejects(
      () => store.readSourceHandles({ ...scope("reader-a"), expectedRevision: "rev-old" }),
      /Stale evidence index revision/
    );
  });

  test("runtime role is not table owner and does not bypass RLS", async () => {
    const result = await admin.query(
      "SELECT r.rolbypassrls, pg_get_userbyid(c.relowner) AS owner FROM pg_roles r CROSS JOIN pg_class c WHERE r.rolname=$1 AND c.relname=$2",
      ["hoid_it_runtime", "hoid_evidence_source_handles"]
    );
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].rolbypassrls, false);
    assert.notEqual(result.rows[0].owner, "hoid_it_runtime");
  });
} finally {
  if (runtime) await runtime.end();
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_source_handles CASCADE");
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_index_revisions CASCADE");
  await admin.query("DROP ROLE IF EXISTS hoid_it_runtime");
  await admin.end();
}
