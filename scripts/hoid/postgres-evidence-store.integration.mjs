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
  await admin.query("DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hoid_it_runtime') THEN EXECUTE 'DROP OWNED BY hoid_it_runtime'; EXECUTE 'DROP ROLE hoid_it_runtime'; END IF; END $$");
  await admin.query("CREATE ROLE hoid_it_runtime LOGIN PASSWORD 'hoid-runtime-ci-only'");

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

  // Build an explicit runtime URL rather than relying on Pool option precedence
  // over credentials embedded in HOID_TEST_DATABASE_URL.
  const runtimeUrl = new URL(connectionString);
  runtimeUrl.username = "hoid_it_runtime";
  runtimeUrl.password = runtimePassword;
  runtime = new Pool({ connectionString: runtimeUrl.toString(), max: 2 });

  const identity = await runtime.query("SELECT current_user AS current_user, session_user AS session_user");
  assert.equal(identity.rows[0]?.current_user, "hoid_it_runtime");
  assert.equal(identity.rows[0]?.session_user, "hoid_it_runtime");

  const store = createPostgresEvidenceStore(runtime);
  const scope = readerId => ({
    readerId, workId: "work-a", sourceId: "source-a",
    editionId: "edition-a", expectedRevision: "rev-1"
  });

  assert.deepEqual(await store.readSourceHandles(scope("reader-a")), {
    revision: "rev-1", handles: ["handle-a"]
  });
  assert.deepEqual(await store.readSourceHandles(scope("reader-b")), {
    revision: "rev-1", handles: ["handle-b"]
  });

  const unscoped = await runtime.query("SELECT evidence_handle FROM hoid_evidence_source_handles");
  assert.deepEqual(unscoped.rows, []);

  await assert.rejects(
    () => store.readSourceHandles({ ...scope("reader-a"), expectedRevision: "rev-old" }),
    /Stale evidence index revision/
  );

  const role = await admin.query(
    "SELECT r.rolbypassrls, pg_get_userbyid(c.relowner) AS owner FROM pg_roles r CROSS JOIN pg_class c WHERE r.rolname=$1 AND c.relname=$2",
    ["hoid_it_runtime", "hoid_evidence_source_handles"]
  );
  assert.equal(role.rows.length, 1);
  assert.equal(role.rows[0].rolbypassrls, false);
  assert.notEqual(role.rows[0].owner, "hoid_it_runtime");
  process.stdout.write("PASS: live PostgreSQL RLS isolation, runtime identity, unscoped denial, revision fence, and non-owner role.\\n");
} finally {
  if (runtime) await runtime.end();
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_source_handles CASCADE");
  await admin.query("DROP TABLE IF EXISTS hoid_evidence_index_revisions CASCADE");
  await admin.query("DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hoid_it_runtime') THEN EXECUTE 'REVOKE USAGE ON SCHEMA public FROM hoid_it_runtime'; EXECUTE 'DROP OWNED BY hoid_it_runtime'; EXECUTE 'DROP ROLE hoid_it_runtime'; END IF; END $$");
  await admin.end();
}
