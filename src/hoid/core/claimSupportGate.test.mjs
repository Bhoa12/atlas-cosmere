import test from "node:test";
import assert from "node:assert/strict";
import { gateClaimSupport } from "./claimSupportGate.mjs";

const claims = [{ claimId: "c1" }];
const links = { valid: true, links: [{ claimId: "c1", evidenceId: "e1" }] };
const assessment = (outcome = "supported") => [{
  claimId: "c1", evidenceIds: ["e1"], outcome,
  assessorId: "assessor-v1", rubricVersion: "rubric-1"
}];

test("allows complete supported assessment with exact evidence binding", () => {
  assert.deepEqual(gateClaimSupport(claims, links, assessment()), {
    allowed: true, reason: "all_claims_supported"
  });
});
test("fails closed for missing assessment", () => {
  assert.equal(gateClaimSupport(claims, links, []).reason, "missing_assessment");
});
test("fails closed for contradicted or insufficient outcomes", () => {
  assert.equal(gateClaimSupport(claims, links, assessment("contradicted")).reason, "claim_contradicted");
  assert.equal(gateClaimSupport(claims, links, assessment("insufficient")).reason, "claim_not_supported");
});
test("rejects assessment bound to different evidence", () => {
  assert.equal(gateClaimSupport(claims, links, [{
    ...assessment()[0], evidenceIds: ["e2"]
  }]).reason, "evidence_binding_mismatch");
});
test("rejects duplicate assessments and sparse arrays", () => {
  assert.equal(gateClaimSupport(claims, links, [...assessment(), ...assessment()]).reason,
    "invalid_assessment_binding");
  const sparse = new Array(1);
  assert.equal(gateClaimSupport(claims, links, sparse).reason, "invalid_input");
});
