import test from "node:test";
import assert from "node:assert/strict";
import { authorizeClaimEvidenceInput } from "./claim-evidence-input-boundary.mjs";

const progress = { byWork: { mistborn1: { editionId: "edition1", throughChapter: 8 } } };
const evidence = [{ id: "ev1", sourceUnits: [{ workId: "mistborn1", editionId: "edition1", chapterOrdinal: 5 }] }];
const claims = [{ id: "claim1", kind: "fact", evidenceIds: ["ev1"] }];
const run = (overrides = {}) => authorizeClaimEvidenceInput({ claims, evidenceRecords: evidence, progress, ...overrides });

test("accepts a bounded plain-data snapshot", () => {
  assert.equal(run().allowed, true);
});

test("rejects sparse arrays", () => {
  const sparse = new Array(1);
  assert.equal(run({ claims: sparse }).allowed, false);
});

test("rejects accessor array entries without invoking them", () => {
  let invoked = false;
  const hostile = [];
  Object.defineProperty(hostile, "0", { enumerable: true, get() { invoked = true; return claims[0]; } });
  hostile.length = 1;
  assert.equal(run({ claims: hostile }).allowed, false);
  assert.equal(invoked, false);
});

test("rejects arrays with custom properties", () => {
  const hostile = [...claims];
  hostile.extra = true;
  assert.equal(run({ claims: hostile }).allowed, false);
});

test("rejects oversized collections before iteration", () => {
  assert.equal(run({ claims: Array.from({ length: 201 }, () => claims[0]) }).allowed, false);
});

test("rejects accessor-backed progress without invoking it", () => {
  let invoked = false;
  const byWork = {};
  Object.defineProperty(byWork, "mistborn1", { enumerable: true, get() { invoked = true; return progress.byWork.mistborn1; } });
  assert.equal(run({ progress: { byWork } }).allowed, false);
  assert.equal(invoked, false);
});

test("rejects class instances and symbol properties", () => {
  class State { constructor() { this.editionId = "edition1"; this.throughChapter = 8; } }
  assert.equal(run({ progress: { byWork: { mistborn1: new State() } } }).allowed, false);
  const withSymbol = { ...claims[0], [Symbol("hidden")]: true };
  assert.equal(run({ claims: [withSymbol] }).allowed, false);
});

test("rejects malformed or oversized source-unit arrays", () => {
  const tooMany = Array.from({ length: 101 }, () => evidence[0].sourceUnits[0]);
  assert.equal(run({ evidenceRecords: [{ id: "ev1", sourceUnits: tooMany }] }).allowed, false);
});

test("still denies evidence beyond reader progress", () => {
  const later = [{ id: "ev1", sourceUnits: [{ workId: "mistborn1", editionId: "edition1", chapterOrdinal: 9 }] }];
  assert.equal(run({ evidenceRecords: later }).allowed, false);
});

test("rejects top-level accessors without invoking them", () => {
  let invoked = false;
  const hostile = {};
  Object.defineProperties(hostile, {
    claims: { enumerable: true, get() { invoked = true; return claims; } },
    evidenceRecords: { enumerable: true, value: evidence },
    progress: { enumerable: true, value: progress },
  });
  assert.equal(authorizeClaimEvidenceInput(hostile).allowed, false);
  assert.equal(invoked, false);
});
