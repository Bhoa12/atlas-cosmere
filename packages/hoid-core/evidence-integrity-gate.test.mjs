import test from "node:test";
import assert from "node:assert/strict";
import { validateEvidenceBundle } from "./evidence-integrity-gate.mjs";

const expected = { readerId: "reader:001", workId: "mistborn-final-empire", editionId: "edition:es-001", progressRevision: 7 };
const evidence = {
  id: "ev:chapter-04-a", sourceId: "src:private-epub-01", workId: expected.workId,
  editionId: expected.editionId, sourceDigest: "a".repeat(64), chapterOrdinal: 4,
  authorization: "allow", reviewStatus: "approved"
};
const claim = { id: "claim:001", text: "A grounded explanation.", evidenceIds: [evidence.id] };
const bundle = () => ({ ...expected, evidence: [{ ...evidence }], claims: [{ ...claim, evidenceIds: [...claim.evidenceIds] }] });

test("accepts claims linked to approved evidence in the exact reader context", () => {
  assert.equal(validateEvidenceBundle(bundle(), expected).ok, true);
});
test("rejects a stale progress revision", () => {
  assert.equal(validateEvidenceBundle(bundle(), { ...expected, progressRevision: 8 }).code, "CONTEXT_MISMATCH");
});
test("rejects evidence from another work or edition", () => {
  const b = bundle(); b.evidence[0].workId = "elantris";
  assert.equal(validateEvidenceBundle(b, expected).code, "INVALID_OR_UNAUTHORIZED_EVIDENCE");
});
test("rejects evidence without an allow decision or approved review", () => {
  const b = bundle(); b.evidence[0].authorization = "unknown";
  assert.equal(validateEvidenceBundle(b, expected).code, "INVALID_OR_UNAUTHORIZED_EVIDENCE");
});
test("rejects duplicate evidence identifiers", () => {
  const b = bundle(); b.evidence.push({ ...evidence });
  assert.equal(validateEvidenceBundle(b, expected).code, "DUPLICATE_EVIDENCE_ID");
});
test("rejects claims with no supporting evidence", () => {
  const b = bundle(); b.claims[0].evidenceIds = [];
  assert.equal(validateEvidenceBundle(b, expected).code, "INVALID_CLAIM");
});
test("rejects unresolved claim references", () => {
  const b = bundle(); b.claims[0].evidenceIds = ["ev:not-present"];
  assert.equal(validateEvidenceBundle(b, expected).code, "UNRESOLVED_CLAIM_REFERENCE");
});
test("rejects duplicate claim identifiers", () => {
  const b = bundle(); b.claims.push({ ...claim });
  assert.equal(validateEvidenceBundle(b, expected).code, "DUPLICATE_CLAIM_ID");
});
test("rejects malformed source digests", () => {
  const b = bundle(); b.evidence[0].sourceDigest = "not-a-digest";
  assert.equal(validateEvidenceBundle(b, expected).code, "INVALID_OR_UNAUTHORIZED_EVIDENCE");
});
test("does not mutate caller-owned inputs", () => {
  const b = bundle(); const before = JSON.stringify(b);
  validateEvidenceBundle(b, expected);
  assert.equal(JSON.stringify(b), before);
});
