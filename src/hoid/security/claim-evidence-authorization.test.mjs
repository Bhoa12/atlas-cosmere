import test from "node:test";
import assert from "node:assert/strict";
import { authorizeClaimEvidenceSet } from "./claim-evidence-authorization.mjs";

const progress = { byWork: { mistborn: { editionId: "en-1", throughChapter: 8 } } };
const evidence = (id, chapterOrdinal = 5) => ({
  id, sourceUnits: [{ workId: "mistborn", editionId: "en-1", chapterOrdinal }]
});

test("authorizes a fact with one in-progress evidence record", () => {
  const result = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [evidence("e1")], progress
  });
  assert.equal(result.allowed, true);
  assert.deepEqual(result.receipts, [{ claimId: "c1", evidenceIds: ["e1"] }]);
});

test("requires multiple distinct records for inference and hypothesis", () => {
  for (const kind of ["inference", "hypothesis"]) {
    const result = authorizeClaimEvidenceSet({
      claims: [{ id: "c1", kind, evidenceIds: ["e1"] }],
      evidenceRecords: [evidence("e1")], progress
    });
    assert.equal(result.code, "INSUFFICIENT_INFERENCE_SUPPORT");
  }
});

test("denies the entire set when any evidence is beyond progress", () => {
  const result = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1", "e2"] }],
    evidenceRecords: [evidence("e1"), evidence("e2", 9)], progress
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "BEYOND_READER_PROGRESS");
});

test("denies evidence from an uncompleted second work", () => {
  const result = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [{ id: "e1", sourceUnits: [
      { workId: "mistborn", editionId: "en-1", chapterOrdinal: 5 },
      { workId: "stormlight", editionId: "en-2", chapterOrdinal: 1 }
    ] }], progress
  });
  assert.equal(result.allowed, false);
});

test("rejects duplicate claim and evidence identifiers", () => {
  const duplicateClaim = authorizeClaimEvidenceSet({
    claims: [
      { id: "c1", kind: "fact", evidenceIds: ["e1"] },
      { id: "c1", kind: "fact", evidenceIds: ["e1"] }
    ], evidenceRecords: [evidence("e1")], progress
  });
  const duplicateEvidence = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [evidence("e1"), evidence("e1")], progress
  });
  assert.equal(duplicateClaim.code, "INVALID_OR_DUPLICATE_CLAIM");
  assert.equal(duplicateEvidence.code, "INVALID_OR_DUPLICATE_EVIDENCE");
});

test("rejects missing evidence references and unused records", () => {
  const missing = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["missing"] }],
    evidenceRecords: [evidence("e1")], progress
  });
  const unused = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [evidence("e1"), evidence("e2")], progress
  });
  assert.equal(missing.code, "MISSING_OR_DUPLICATE_CLAIM_EVIDENCE");
  assert.equal(unused.code, "UNREFERENCED_EVIDENCE");
});

test("rejects malformed or empty claim sets", () => {
  assert.equal(authorizeClaimEvidenceSet({
    claims: [], evidenceRecords: [evidence("e1")], progress
  }).code, "INVALID_INPUT");
  assert.equal(authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "opinion", evidenceIds: ["e1"] }],
    evidenceRecords: [evidence("e1")], progress
  }).code, "INVALID_OR_DUPLICATE_CLAIM");
});

test("rejects narrative payload fields instead of accepting text at this boundary", () => {
  const result = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [{ ...evidence("e1"), passage: "must never enter this boundary" }],
    progress
  });
  assert.equal(result.code, "INVALID_OR_DUPLICATE_EVIDENCE");
});

test("rejects accessors without executing them", () => {
  let invoked = false;
  const hostile = { id: "e1", sourceUnits: [] };
  Object.defineProperty(hostile, "passage", {
    enumerable: true,
    get() { invoked = true; return "private text"; }
  });
  const result = authorizeClaimEvidenceSet({
    claims: [{ id: "c1", kind: "fact", evidenceIds: ["e1"] }],
    evidenceRecords: [hostile], progress
  });
  assert.equal(result.allowed, false);
  assert.equal(invoked, false);
});
