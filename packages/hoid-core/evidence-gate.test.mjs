import test from "node:test";
import assert from "node:assert/strict";
import { evaluateEvidence, filterEvidence } from "./evidence-gate.mjs";

const progress = { bookId: "mistborn-1", editionId: "ed-a", maxUnitOrder: 12 };
const evidence = {
  id: "ev-1", bookId: "mistborn-1", editionId: "ed-a",
  unitOrder: 12, spoilerScope: "book-local", verification: "source-backed"
};

test("allows verified evidence at the current reading boundary", () => {
  assert.equal(evaluateEvidence({ evidence, progress }).allowed, true);
});
test("rejects evidence from a later chapter", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, unitOrder: 13 }, progress }).reason,
    "AFTER_READING_PROGRESS");
});
test("rejects cross-book evidence", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, bookId: "mistborn-2" }, progress }).reason,
    "SCOPE_MISMATCH");
});
test("rejects cross-edition evidence", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, editionId: "ed-b" }, progress }).reason,
    "SCOPE_MISMATCH");
});
test("rejects global or unknown spoiler scope", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, spoilerScope: "cosmere-wide" }, progress }).reason,
    "UNSAFE_SCOPE");
});
test("fails closed when provenance is missing", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, unitOrder: undefined }, progress }).reason,
    "MISSING_BOUNDARY");
});
test("rejects unverified evidence", () => {
  assert.equal(evaluateEvidence({ evidence: { ...evidence, verification: "inferred" }, progress }).reason,
    "UNVERIFIED_EVIDENCE");
});
test("partitions allowed and rejected evidence without dropping items", () => {
  const result = filterEvidence([evidence, { ...evidence, unitOrder: 99 }], progress);
  assert.equal(result.allowed.length, 1);
  assert.equal(result.rejected.length, 1);
});
test("invalid progress is rejected", () => {
  assert.equal(evaluateEvidence({ evidence, progress: { ...progress, maxUnitOrder: -1 } }).reason,
    "INVALID_PROGRESS");
});
