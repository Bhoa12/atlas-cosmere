import test from "node:test";
import assert from "node:assert/strict";
import { evaluateReadingEvidence, filterReadingEvidence } from "./reading-context-policy.mjs";

const progress = {
  bookId: "mistborn-final-empire",
  editionId: "edition-es-1",
  manifestId: "manifest-verified-1",
  manifestVerified: true,
  lastCompletedOrdinal: 12
};
const evidence = (overrides = {}) => ({
  id: "ev-1",
  bookId: progress.bookId,
  editionId: progress.editionId,
  manifestId: progress.manifestId,
  unitOrdinal: 8,
  provenanceStatus: "verified",
  scope: "book",
  ...overrides
});

test("authorizes verified evidence at or before completed progress", () => {
  assert.equal(evaluateReadingEvidence(progress, evidence()).allowed, true);
  assert.equal(evaluateReadingEvidence(progress, evidence({ unitOrdinal: 12 })).allowed, true);
});

test("blocks evidence beyond reader progress", () => {
  assert.equal(evaluateReadingEvidence(progress, evidence({ unitOrdinal: 13 })).reason, "BEYOND_READER_PROGRESS");
});

test("fails closed when progress or manifest is not verified", () => {
  assert.equal(evaluateReadingEvidence({ ...progress, manifestVerified: false }, evidence()).allowed, false);
  assert.equal(evaluateReadingEvidence({ ...progress, lastCompletedOrdinal: NaN }, evidence()).allowed, false);
});

test("requires exact book, edition and manifest identity", () => {
  assert.equal(evaluateReadingEvidence(progress, evidence({ bookId: "stormlight" })).reason, "BOOK_MISMATCH");
  assert.equal(evaluateReadingEvidence(progress, evidence({ editionId: "edition-other" })).reason, "EDITION_MISMATCH");
  assert.equal(evaluateReadingEvidence(progress, evidence({ manifestId: "manifest-other" })).reason, "MANIFEST_MISMATCH");
});

test("blocks unverified provenance and cross-book/global scopes", () => {
  assert.equal(evaluateReadingEvidence(progress, evidence({ provenanceStatus: "unverified" })).reason, "PROVENANCE_NOT_VERIFIED");
  assert.equal(evaluateReadingEvidence(progress, evidence({ scope: "cosmere" })).reason, "SCOPE_NOT_BOOK_LOCAL");
  assert.equal(evaluateReadingEvidence(progress, evidence({ scope: "global" })).reason, "SCOPE_NOT_BOOK_LOCAL");
});

test("rejects malformed or negative evidence ordinals", () => {
  assert.equal(evaluateReadingEvidence(progress, evidence({ unitOrdinal: -1 })).reason, "EVIDENCE_METADATA_INVALID");
  assert.equal(evaluateReadingEvidence(progress, null).reason, "INVALID_INPUT");
});

test("partitions a mixed collection without leaking rejected items", () => {
  const result = filterReadingEvidence(progress, [
    evidence({ id: "safe" }),
    evidence({ id: "future", unitOrdinal: 99 }),
    evidence({ id: "other-book", bookId: "elantris" })
  ]);
  assert.deepEqual(result.allowed.map(x => x.id), ["safe"]);
  assert.deepEqual(result.rejected.map(x => x.reason), ["BEYOND_READER_PROGRESS", "BOOK_MISMATCH"]);
});

test("rejects a non-array collection", () => {
  assert.equal(filterReadingEvidence(progress, null).rejected[0].reason, "INVALID_EVIDENCE_COLLECTION");
});
