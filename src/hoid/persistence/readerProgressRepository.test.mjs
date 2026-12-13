import test from "node:test";
import assert from "node:assert/strict";
import { createReaderProgressRepository } from "./readerProgressRepository.mjs";

function memoryStore() {
  const rows = new Map(), id = key => [key.readerId,key.workId,key.editionId,key.manifestRevision].join("|");
  return {
    async read(key) { return rows.get(id(key)) ?? null; },
    async compareAndSwap(key, expected, next) {
      const current = rows.get(id(key));
      if ((current?.revision ?? 0) !== expected) return { status: "conflict" };
      const row = { ...key, ...next }; rows.set(id(key), row); return row;
    }
  };
}
const key = { workId:"work-a", editionId:"edition-1", manifestRevision:"manifest-1" };
const setup = () => createReaderProgressRepository({ store:memoryStore(), clock:()=>"2026-12-13T14:00:00.000Z" });

test("creates initial snapshot at revision one", async () => {
  const r=await setup().advance("reader-a",key,{expectedRevision:0,completedThroughChapter:3});
  assert.equal(r.status,"updated"); assert.equal(r.snapshot.revision,1); assert.equal(r.snapshot.completedThroughChapter,3);
});
test("uses authenticated reader and isolates accounts", async () => {
  const repo=setup(); await repo.advance("reader-a",{...key,readerId:"attacker"},{expectedRevision:0,completedThroughChapter:4});
  assert.equal(await repo.get("reader-b",key),null); assert.equal((await repo.get("reader-a",key)).completedThroughChapter,4);
});
test("isolates work, edition and manifest", async () => {
  const repo=setup(); await repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:7});
  assert.equal(await repo.get("reader-a",{...key,workId:"work-b"}),null);
  assert.equal(await repo.get("reader-a",{...key,editionId:"edition-2"}),null);
  assert.equal(await repo.get("reader-a",{...key,manifestRevision:"manifest-2"}),null);
});
test("rejects stale revisions without overwriting", async () => {
  const repo=setup(); await repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:2});
  const r=await repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:9});
  assert.equal(r.status,"conflict"); assert.equal(r.current.completedThroughChapter,2);
});
test("rejects backwards progress", async () => {
  const repo=setup(); await repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:8});
  await assert.rejects(repo.advance("reader-a",key,{expectedRevision:1,completedThroughChapter:5}),/progress_cannot_move_backwards/);
});
test("concurrent writers cannot both commit one revision", async () => {
  const repo=setup(); const out=await Promise.all([
    repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:4}),
    repo.advance("reader-a",key,{expectedRevision:0,completedThroughChapter:6})
  ]);
  assert.equal(out.filter(x=>x.status==="updated").length,1); assert.equal(out.filter(x=>x.status==="conflict").length,1);
});
test("rejects malformed keys and updates", async () => {
  const repo=setup(); await assert.rejects(repo.get("reader-a",{workId:"x"}),/invalid_progress_key/);
  await assert.rejects(repo.advance("reader-a",key,{expectedRevision:-1,completedThroughChapter:2}),/invalid_progress_update/);
});
test("rejects malformed persisted records", async () => {
  const store={read:async()=>({...key,readerId:"reader-a",completedThroughChapter:"9",revision:1,updatedAt:"now"}),compareAndSwap:async()=>null};
  await assert.rejects(createReaderProgressRepository({store}).get("reader-a",key),/invalid_stored_progress/);
});
