import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimEvidenceLinks } from "./validateClaimEvidenceLinks.mjs";

const evidence = {
  id: "ev1", verified: true, workId: "mistborn-final-empire",
  editionId: "edition-a", resourceId: "chapter-3.xhtml", locator: "chapter-3#p4"
};

test("accepts claims linked to verified, edition-scoped evidence", () => {
  assert.deepEqual(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: ["ev1"] }], evidences: [evidence]
  }), { status: "links_valid", claimCount: 1, evidenceCount: 1 });
});

test("rejects a claim with no evidence", () => {
  assert.equal(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: [] }], evidences: [evidence]
  }).status, "deny_unverified");
});

test("rejects dangling and duplicate evidence IDs", () => {
  assert.equal(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: ["missing"] }], evidences: [evidence]
  }).status, "deny_unverified");
  assert.equal(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: ["ev1"] }], evidences: [evidence, evidence]
  }).status, "deny_unverified");
});

test("rejects unverified or incomplete provenance", () => {
  assert.equal(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: ["ev1"] }],
    evidences: [{ ...evidence, verified: false }]
  }).status, "deny_unverified");
  assert.equal(validateClaimEvidenceLinks({
    claims: [{ id: "c1", evidenceIds: ["ev1"] }],
    evidences: [{ ...evidence, editionId: "" }]
  }).status, "deny_unverified");
});

test("fails closed for malformed top-level input", () => {
  assert.deepEqual(validateClaimEvidenceLinks({ claims: null, evidences: [] }),
    { status: "abstain", reason: "invalid_input" });
});
