import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimEvidenceBundle } from "../../src/hoid/answer/validateClaimEvidenceBundle.mjs";

const valid = () => ({
  progressRevision: "rev-7",
  claims: [{ id: "c1", evidenceIds: ["e1"] }],
  evidence: [{ id: "e1", authorizationId: "auth-1", progressRevision: "rev-7" }],
});

test("accepts a fully linked bundle at one progress revision", () => {
  assert.equal(validateClaimEvidenceBundle(valid()).ok, true);
});

test("rejects a claim without evidence", () => {
  const b = valid(); b.claims[0].evidenceIds = [];
  assert.equal(validateClaimEvidenceBundle(b).code, "claim_without_evidence");
});

test("rejects unknown and orphan evidence", () => {
  const b = valid(); b.claims[0].evidenceIds = ["missing"];
  assert.equal(validateClaimEvidenceBundle(b).code, "unknown_evidence_reference");
  const c = valid(); c.evidence.push({ id: "e2", authorizationId: "auth-2", progressRevision: "rev-7" });
  assert.equal(validateClaimEvidenceBundle(c).code, "orphan_evidence");
});

test("rejects stale evidence revision and duplicate identifiers", () => {
  const b = valid(); b.evidence[0].progressRevision = "rev-6";
  assert.equal(validateClaimEvidenceBundle(b).code, "invalid_or_stale_evidence");
  const c = valid(); c.claims.push({ id: "c1", evidenceIds: ["e1"] });
  assert.equal(validateClaimEvidenceBundle(c).code, "duplicate_claim_id");
});

test("fails closed on sparse arrays and hostile inspection", () => {
  const b = valid(); b.claims = Array(1);
  assert.equal(validateClaimEvidenceBundle(b).code, "sparse_claims");
  const hostile = new Proxy({}, { get() { throw new Error("blocked"); } });
  assert.equal(validateClaimEvidenceBundle(hostile).code, "inspection_failed");
});
