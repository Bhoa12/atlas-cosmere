import test from "node:test";
import assert from "node:assert/strict";
import { authorizeClaimSupport } from "../../src/hoid/safety/authorizeClaimSupport.mjs";

const authorizedEvidenceIds = ["ev-a", "ev-b"];

test("permits claims backed by authorized evidence identifiers", () => {
  assert.equal(authorizeClaimSupport({
    assessments: [{ claimId: "c1", verdict: "supported", evidenceIds: ["ev-a"] }],
    authorizedEvidenceIds
  }).status, "permit");
});

test("rejects unsupported or uncertain claims", () => {
  for (const verdict of ["unsupported", "uncertain", "unknown"]) {
    assert.equal(authorizeClaimSupport({
      assessments: [{ claimId: "c1", verdict, evidenceIds: ["ev-a"] }],
      authorizedEvidenceIds
    }).status, "reject");
  }
});

test("rejects evidence outside the already-authorized set", () => {
  assert.equal(authorizeClaimSupport({
    assessments: [{ claimId: "c1", verdict: "supported", evidenceIds: ["ev-secret"] }],
    authorizedEvidenceIds
  }).status, "reject");
});

test("rejects claims without evidence and duplicate claim IDs", () => {
  assert.equal(authorizeClaimSupport({
    assessments: [{ claimId: "c1", verdict: "supported", evidenceIds: [] }],
    authorizedEvidenceIds
  }).status, "reject");
  assert.equal(authorizeClaimSupport({
    assessments: [
      { claimId: "c1", verdict: "supported", evidenceIds: ["ev-a"] },
      { claimId: "c1", verdict: "supported", evidenceIds: ["ev-b"] }
    ],
    authorizedEvidenceIds
  }).status, "reject");
});

test("abstains on malformed top-level inputs", () => {
  assert.equal(authorizeClaimSupport({ assessments: null, authorizedEvidenceIds }).status, "abstain");
});

test("does not allow duplicate IDs in authorization input", () => {
  assert.equal(authorizeClaimSupport({
    assessments: [{ claimId: "c1", verdict: "supported", evidenceIds: ["ev-a"] }],
    authorizedEvidenceIds: ["ev-a", "ev-a"]
  }).status, "abstain");
});
