import test from "node:test";
import assert from "node:assert/strict";
import { validateEntailmentAssessment } from "../../src/hoid/safety/validateEntailmentAssessment.mjs";

const request = {
  claims: [{ id: "c1", text: "synthetic claim" }, { id: "c2", text: "another synthetic claim" }],
  evidence: [{ id: "e1", version: "v1", untrustedText: "synthetic evidence" }]
};
const good = [
  { claimId: "c1", verdict: "supported", evidence: [{ id: "e1", version: "v1" }] },
  { claimId: "c2", verdict: "uncertain", evidence: [] }
];

test("accepts complete assessments bound to exact evidence versions", () => {
  assert.equal(validateEntailmentAssessment({ request, assessments: good }).status, "valid");
});
test("rejects omitted or duplicate claim assessments", () => {
  assert.equal(validateEntailmentAssessment({ request, assessments: good.slice(0, 1) }).status, "abstain");
  assert.equal(validateEntailmentAssessment({ request, assessments: [good[0], good[0]] }).status, "reject");
});
test("rejects unknown evidence and version drift", () => {
  const stale = [{ ...good[0], evidence: [{ id: "e1", version: "v2" }] }, good[1]];
  assert.equal(validateEntailmentAssessment({ request, assessments: stale }).reason, "unknown-or-stale-evidence");
});
test("supported verdict must cite at least one evidence item", () => {
  const empty = [{ ...good[0], evidence: [] }, good[1]];
  assert.equal(validateEntailmentAssessment({ request, assessments: empty }).reason, "supported-without-evidence");
});
test("rejects malformed request evidence identifiers", () => {
  assert.equal(validateEntailmentAssessment({ request: { ...request, evidence: [{ id: "e1", version: "" }] }, assessments: good }).status, "abstain");
});
