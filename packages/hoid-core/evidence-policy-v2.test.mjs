import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateEvidenceV2,
  filterEvidenceV2,
  EVIDENCE_DENIAL_REASONS as R,
} from "./evidence-policy-v2.mjs";

const progress = { bookId: "mistborn-1", editionId: "ed-es-1", maxUnitIndex: 12 };
const evidence = (overrides = {}) => ({
  id: "ev-001",
  bookId: "mistborn-1",
  editionId: "ed-es-1",
  unitIndex: 8,
  scope: "book",
  sourceStatus: "verified",
  ...overrides,
});

test("allows verified evidence at or before the reader position", () => {
  assert.equal(evaluateEvidenceV2(progress, evidence()).allowed, true);
  assert.equal(evaluateEvidenceV2(progress, evidence({ unitIndex: 12 })).allowed, true);
});

test("blocks evidence from a later unit", () => {
  assert.equal(evaluateEvidenceV2(progress, evidence({ unitIndex: 13 })).reason, R.FUTURE_UNIT);
});

test("fails closed for missing or malformed progress", () => {
  assert.equal(evaluateEvidenceV2(null, evidence()).reason, R.INVALID_PROGRESS);
  assert.equal(evaluateEvidenceV2({ ...progress, maxUnitIndex: -1 }, evidence()).reason, R.INVALID_PROGRESS);
});

test("requires verified provenance and book-local scope", () => {
  assert.equal(evaluateEvidenceV2(progress, evidence({ sourceStatus: "unknown" })).reason, R.UNVERIFIED_SOURCE);
  assert.equal(evaluateEvidenceV2(progress, evidence({ scope: "cosmere" })).reason, R.UNSUPPORTED_SCOPE);
});

test("requires exact book and edition identity", () => {
  assert.equal(evaluateEvidenceV2(progress, evidence({ bookId: "other" })).reason, R.BOOK_MISMATCH);
  assert.equal(evaluateEvidenceV2(progress, evidence({ editionId: "other" })).reason, R.EDITION_MISMATCH);
});

test("rejects malformed evidence and unit indexes", () => {
  assert.equal(evaluateEvidenceV2(progress, null).reason, R.INVALID_EVIDENCE);
  assert.equal(evaluateEvidenceV2(progress, evidence({ unitIndex: 1.5 })).reason, R.INVALID_UNIT);
  assert.equal(evaluateEvidenceV2(progress, evidence({ unitIndex: -1 })).reason, R.INVALID_UNIT);
});

test("filters records without leaking rejected items into the allowed set", () => {
  const result = filterEvidenceV2(progress, [evidence(), evidence({ id: "future", unitIndex: 99 })]);
  assert.equal(result.allowed.length, 1);
  assert.equal(result.rejected.length, 1);
  assert.equal(result.rejected[0].reason, R.FUTURE_UNIT);
});

test("rejects a non-array retrieval result", () => {
  const result = filterEvidenceV2(progress, null);
  assert.equal(result.allowed.length, 0);
  assert.equal(result.rejected[0].reason, R.INVALID_EVIDENCE);
});
