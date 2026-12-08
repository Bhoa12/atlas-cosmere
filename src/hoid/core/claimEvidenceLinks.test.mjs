import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimEvidenceLinks } from "./claimEvidenceLinks.mjs";

const evidence = [{ evidenceId: "e1" }, { evidenceId: "e2" }];

test("accepts claims linked to known evidence", () => {
  const result = validateClaimEvidenceLinks([{ claimId: "c1", evidenceIds: ["e1", "e2"] }], evidence);
  assert.equal(result.valid, true);
  assert.deepEqual(result.links, [{ claimId: "c1", evidenceId: "e1" }, { claimId: "c1", evidenceId: "e2" }]);
});

test("rejects a claim without evidence", () => {
  assert.equal(validateClaimEvidenceLinks([{ claimId: "c1", evidenceIds: [] }], evidence).reason, "claim_without_evidence");
});

test("rejects unknown and duplicate evidence references", () => {
  assert.equal(validateClaimEvidenceLinks([{ claimId: "c1", evidenceIds: ["missing"] }], evidence).reason, "unknown_evidence_reference");
  assert.equal(validateClaimEvidenceLinks([{ claimId: "c1", evidenceIds: ["e1", "e1"] }], evidence).reason, "duplicate_evidence_reference");
});

test("rejects duplicate IDs and malformed records", () => {
  assert.equal(validateClaimEvidenceLinks([{ claimId: "c1", evidenceIds: ["e1"] }, { claimId: "c1", evidenceIds: ["e2"] }], evidence).reason, "duplicate_claim_id");
  assert.equal(validateClaimEvidenceLinks([], [{ evidenceId: "e1" }, { evidenceId: "e1" }]).reason, "duplicate_evidence_id");
  assert.equal(validateClaimEvidenceLinks([Object.create({ claimId: "c1", evidenceIds: ["e1"] })], evidence).reason, "invalid_claim");
});

test("rejects accessor-backed fields without invoking them", () => {
  let invoked = false;
  const claim = { claimId: "c1", evidenceIds: ["e1"] };
  Object.defineProperty(claim, "claimId", { get() { invoked = true; return "c1"; } });
  assert.equal(validateClaimEvidenceLinks([claim], evidence).reason, "invalid_claim_id");
  assert.equal(invoked, false);
});
