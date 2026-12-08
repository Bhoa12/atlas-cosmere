import test from "node:test";
import assert from "node:assert/strict";
import { deepFreezeSnapshot } from "./deepFreezeSnapshot.mjs";

test("deep-freezes nested records and arrays", () => {
  const snapshot = { workIds: ["final"], progress: { chapter: 3 } };
  deepFreezeSnapshot(snapshot);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.workIds), true);
  assert.equal(Object.isFrozen(snapshot.progress), true);
  assert.throws(() => { snapshot.progress.chapter = 4; }, TypeError);
  assert.throws(() => { snapshot.workIds.push("well"); }, TypeError);
});

test("is idempotent for an already frozen tree", () => {
  const snapshot = Object.freeze({ nested: Object.freeze({ ok: true }) });
  assert.equal(deepFreezeSnapshot(snapshot), snapshot);
});
