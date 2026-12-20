import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimEvidenceBundle } from "./claim-evidence-gate.mjs";

const boundary = Object.freeze({
  subjectId: "reader-1", workId: "mistborn-final-empire",
  editionId: "epub-es-1", revision: "rev-7", maxUnitOrder: 12
});
const evidence = () => ({
  id: "ev-1", sourceId: "source-1", workId: boundary.workId,
  editionId: boundary.editionId, unitOrder: 10, verification: "verified",
  quarantined: false, lineageQuarantined: false
});
const bundle = () => ({
  subjectId: boundary.subjectId, workId: boundary.workId,
  editionId: boundary.editionId, progressRevision: boundary.revision,
  maxUnitOrder: boundary.maxUnitOrder, evidence: [evidence()],
  claims: [{ id: "claim-1", evidenceIds: ["ev-1"] }]
});

test("accepts a claim only when verified evidence is bound to the exact reader boundary", () => {
  const result = validateClaimEvidenceBundle(bundle(), boundary);
  assert.equal(result.allowed, true);
  assert.equal(result.code, "CLAIM_EVIDENCE_BOUND");
  assert.equal(Object.isFrozen(result), true);
});

test("rejects a different edition even when the work and unit order match", () => {
  const input = bundle();
  input.evidence[0].editionId = "epub-en-1";
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "EVIDENCE_SCOPE_MISMATCH");
});

test("rejects evidence beyond the trusted reading boundary", () => {
  const input = bundle();
  input.evidence[0].unitOrder = 13;
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "EVIDENCE_BEYOND_READING_BOUNDARY");
});

test("rejects quarantined evidence and quarantined lineage", () => {
  const input = bundle();
  input.evidence[0].lineageQuarantined = true;
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "UNVERIFIED_OR_QUARANTINED_EVIDENCE");
});

test("rejects claims that reference missing evidence", () => {
  const input = bundle();
  input.claims[0].evidenceIds = ["missing"];
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "CLAIM_WITHOUT_VERIFIED_EVIDENCE");
});

test("rejects duplicate evidence identifiers", () => {
  const input = bundle();
  input.evidence.push({ ...evidence() });
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "DUPLICATE_EVIDENCE_ID");
});

test("rejects a claim with no evidence", () => {
  const input = bundle();
  input.claims[0].evidenceIds = [];
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "INVALID_CLAIM");
});

test("rejects accessor-backed records without invoking getters", () => {
  let invoked = false;
  const input = bundle();
  Object.defineProperty(input, "subjectId", { enumerable: true, get() { invoked = true; return boundary.subjectId; } });
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "INVALID_RECORD_SHAPE");
  assert.equal(invoked, false);
});

test("rejects sparse arrays rather than silently skipping entries", () => {
  const input = bundle();
  input.claims = new Array(1);
  assert.equal(validateClaimEvidenceBundle(input, boundary).code, "EMPTY_OR_INVALID_EVIDENCE_SET");
});
