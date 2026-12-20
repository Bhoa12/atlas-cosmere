import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresAnswerPublicationPort } from "./postgres-answer-publication-adapter.mjs";

const scope = { subjectId:"user-1", workId:"mistborn", editionId:"es-1" };
const publication = { idempotencyKey:"request-key-000001", workId:"mistborn", editionId:"es-1", progressRevision:"r2", answer:{ citations:[] } };

function fakePool({ rows = [{ revision:"r2", work_id:"mistborn", edition_id:"es-1", max_unit_order:9, authorized:true }], failInsert = false, duplicate = false } = {}) {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT")) return { rows };
      if (sql.startsWith("INSERT")) {
        if (failInsert) throw new Error("insert failed");
        return { rows: duplicate === "conflict" ? [] : [{ id:"answer-1" }] };
      }
      return { rows:[] };
    },
    release() { calls.push({ sql:"RELEASE" }); }
  };
  return { calls, pool:{ async connect(){ return client; } } };
}

test("locks the exact reader/work/edition row and commits matching publication", async () => {
  const f = fakePool();
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  const result = await port.run(async tx => {
    const snapshot = await tx.readAuthorizationSnapshot();
    assert.equal(snapshot.maxUnitOrder, 9);
    const id = await tx.insertPublishedAnswer(publication);
    assert.equal(id, "answer-1");
    return "ok";
  });
  assert.equal(result, "ok");
  assert.match(f.calls[0].sql, /BEGIN ISOLATION LEVEL SERIALIZABLE/);
  assert.ok(f.calls[1].sql.includes("subject_id = $1 AND work_id = $2 AND edition_id = $3 FOR UPDATE"));
  assert.deepEqual(f.calls[1].params, ["user-1", "mistborn", "es-1"]);
  assert.match(f.calls[2].sql, /ON CONFLICT/);
  assert.match(f.calls[2].sql, /DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key/);
  assert.equal(f.calls.at(-1).sql, "RELEASE");
  assert.equal(f.calls.some(c => c.sql === "COMMIT"), true);
});

test("rolls back and releases client after insert failure", async () => {
  const f = fakePool({ failInsert:true });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(async tx => {
    await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer(publication);
  }), /insert failed/);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
  assert.equal(f.calls.at(-1).sql, "RELEASE");
});

test("returns the existing answer ID for an exact idempotent retry", async () => {
  const f = fakePool({ duplicate:true });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  const id = await port.run(async tx => {
    await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer(publication);
  });
  assert.equal(id, "answer-1");
  assert.equal(f.calls.some(c => c.sql === "COMMIT"), true);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), false);
});

test("rejects reuse of an idempotency key for a different publication", async () => {
  const f = fakePool({ duplicate:"conflict" });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(async tx => {
    await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer(publication);
  }), /different publication/);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("fails closed when no exact reader/work/edition progress row exists", async () => {
  const f = fakePool({ rows:[] });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(tx => tx.readAuthorizationSnapshot()), /Reader progress row not found/);
  assert.deepEqual(f.calls[1].params, ["user-1", "mistborn", "es-1"]);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("requires trusted server identifiers for reader, work and edition", () => {
  for (const key of ["subjectId", "workId", "editionId"]) {
    assert.throws(() => createPostgresAnswerPublicationPort({ pool:{ async connect(){} }, ...scope, [key]:"" }), new RegExp(key));
  }
});

test("does not allow insertion before the authorization row is locked", async () => {
  const f = fakePool();
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(tx => tx.insertPublishedAnswer(publication)), /must be read/);
  assert.equal(f.calls.some(c => c.sql.startsWith("INSERT")), false);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("rejects publication for another work or edition", async () => {
  const f = fakePool();
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(async tx => {
    await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer({ ...publication, editionId:"es-2" });
  }), /does not match/);
  assert.equal(f.calls.some(c => c.sql.startsWith("INSERT")), false);
});

test("rejects a stale progress revision", async () => {
  const f = fakePool();
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(async tx => {
    await tx.readAuthorizationSnapshot();
    return tx.insertPublishedAnswer({ ...publication, progressRevision:"r1" });
  }), /does not match/);
  assert.equal(f.calls.some(c => c.sql.startsWith("INSERT")), false);
});

test("rejects a revoked progress row at the database boundary", async () => {
  const f = fakePool({ rows:[{ revision:"r2", work_id:"mistborn", edition_id:"es-1", max_unit_order:9, authorized:false }] });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(tx => tx.readAuthorizationSnapshot()), /not authorized/);
  assert.equal(f.calls.some(c => c.sql.startsWith("INSERT")), false);
  assert.equal(f.calls.some(c => c.sql === "ROLLBACK"), true);
});

test("rejects malformed progress metadata", async () => {
  const f = fakePool({ rows:[{ revision:"r2", work_id:"mistborn", edition_id:"es-1", max_unit_order:-1, authorized:true }] });
  const port = createPostgresAnswerPublicationPort({ pool:f.pool, ...scope });
  await assert.rejects(() => port.run(tx => tx.readAuthorizationSnapshot()), /malformed/);
  assert.equal(f.calls.some(c => c.sql.startsWith("INSERT")), false);
});
