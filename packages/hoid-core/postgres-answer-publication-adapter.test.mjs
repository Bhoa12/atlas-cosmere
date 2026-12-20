import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresAnswerPublicationPort } from "./postgres-answer-publication-adapter.mjs";

function fakePool({ rows = [{ revision:"r2", work_id:"mistborn", edition_id:"es-1", max_unit_order:9, authorized:true }], failInsert = false, duplicate = false } = {}) {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT")) return { rows };
      if (sql.startsWith("INSERT")) {
        if (failInsert) throw new Error("insert failed");
        return { rows: duplicate ? [] : [{ id:"answer-1" }] };
      }
      return { rows: [] };
    },
    release() { calls.push({ sql:"RELEASE" }); }
  };
  return { calls, pool:{ async connect(){ return client; } } };
}

test("locks progress and commits publication on one serializable client", async () => {
  const f = fakePool();
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, subjectId:"user-1" });
  const result = await port.run(async tx => {
    const snapshot = await tx.readAuthorizationSnapshot();
    assert.equal(snapshot.maxUnitOrder, 9);
    await tx.insertPublishedAnswer({ idempotencyKey:"request-key-000001", workId:"mistborn", editionId:"es-1", progressRevision:"r2", answer:{ citations:[] } });
    return "ok";
  });
  assert.equal(result, "ok");
  assert.match(f.calls[0].sql, /BEGIN ISOLATION LEVEL SERIALIZABLE/);
  assert.match(f.calls[1].sql, /FOR UPDATE/);
  assert.match(f.calls[2].sql, /ON CONFLICT/);
  assert.equal(f.calls.at(-1).sql, "RELEASE");
  assert.equal(f.calls.some(c => c.sql === "COMMIT"), true);
});

test("rolls back and releases client after insert failure", async () => {
  const f = fakePool({ failInsert:true });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, subjectId:"user-1" });
  await assert.rejects(() => port.run(tx => tx.insertPublishedAnswer({ idempotencyKey:"request-key-000001", workId:"mistborn", editionId:"es-1", progressRevision:"r2", answer:{} })));
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
  assert.equal(f.calls.at(-1).sql, "RELEASE");
});

test("treats duplicate idempotency key as a transaction failure", async () => {
  const f = fakePool({ duplicate:true });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, subjectId:"user-1" });
  await assert.rejects(() => port.run(tx => tx.insertPublishedAnswer({ idempotencyKey:"request-key-000001", workId:"mistborn", editionId:"es-1", progressRevision:"r2", answer:{} })), /Duplicate idempotency key/);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("fails closed when no trusted progress row exists", async () => {
  const f = fakePool({ rows:[] });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, subjectId:"user-1" });
  await assert.rejects(() => port.run(tx => tx.readAuthorizationSnapshot()), /Reader progress row not found/);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("requires a trusted server subject identifier", () => {
  assert.throws(() => createPostgresAnswerPublicationPort({ pool:{ async connect(){} }, subjectId:"" }), /subjectId/);
});
