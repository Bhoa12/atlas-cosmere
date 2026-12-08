import test from "node:test";
import assert from "node:assert/strict";
import { decideSpoilerRelease } from "./spoilerDecisionGate.mjs";

const valid = () => ({ progressCurrent: true, provenanceVerified: true, boundaryAuthorized: true, spoilerAssessment: "clear" });

test("allows only explicit positive checks", () => assert.equal(decideSpoilerRelease(valid()).status, "allow"));
test("blocks out-of-bound evidence", () => assert.equal(decideSpoilerRelease({...valid(), boundaryAuthorized:false}).reason, "SPOILER_BOUNDARY_EXCEEDED"));
test("abstains on stale progress", () => assert.equal(decideSpoilerRelease({...valid(), progressCurrent:false}).status, "abstain"));
test("denies unverified provenance", () => assert.equal(decideSpoilerRelease({...valid(), provenanceVerified:false}).status, "deny_unverified"));
test("blocks detected spoilers", () => assert.equal(decideSpoilerRelease({...valid(), spoilerAssessment:"detected"}).status, "deny_spoiler"));
test("abstains when detector is indeterminate or missing", () => {
  assert.equal(decideSpoilerRelease({...valid(), spoilerAssessment:"indeterminate"}).status, "abstain");
  assert.equal(decideSpoilerRelease({...valid(), spoilerAssessment:undefined}).status, "abstain");
});
test("does not execute accessor inputs", () => {
  let invoked = false;
  const input = valid();
  Object.defineProperty(input, "progressCurrent", { get() { invoked = true; return true; } });
  assert.equal(decideSpoilerRelease(input).status, "abstain");
  assert.equal(invoked, false);
});
test("rejects inherited input fields", () => {
  assert.equal(decideSpoilerRelease(Object.create(valid())).status, "abstain");
});
