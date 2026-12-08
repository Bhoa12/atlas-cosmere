import test from "node:test";
import assert from "node:assert/strict";
import { snapshotRequest } from "../../src/hoid/core/snapshotRequest.mjs";

test("returns a detached snapshot of supported request data", () => {
  const request = { workIds: ["final_empire"], progress: { chapter: 4 } };
  const snapshot = snapshotRequest(request);
  request.progress.chapter = 99;
  request.workIds.push("well_of_ascension");
  assert.equal(snapshot.progress.chapter, 4);
  assert.deepEqual(snapshot.workIds, ["final_empire"]);
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const input = {};
  Object.defineProperty(input, "workId", { enumerable: true, get() { invoked = true; return "x"; } });
  assert.throws(() => snapshotRequest(input), /accessor/);
  assert.equal(invoked, false);
});

test("rejects cycles, symbols, sparse arrays, and non-finite numbers", () => {
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => snapshotRequest(cyclic), /cyclic/);
  assert.throws(() => snapshotRequest({ [Symbol("secret")]: 1 }), /symbol/);
  const sparse = []; sparse.length = 1;
  assert.throws(() => snapshotRequest(sparse), /sparse/);
  assert.throws(() => snapshotRequest({ score: Infinity }), /non_finite/);
});

test("rejects exotic prototypes and array side properties", () => {
  assert.throws(() => snapshotRequest(new Date()), /exotic/);
  const array = [1]; array.extra = true;
  assert.throws(() => snapshotRequest(array), /array_extra/);
});
