import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimWorkScope } from "../../src/hoid/answer/validateClaimWorkScope.mjs";

const valid = () => ({
  claims: [{ id: "c1", workId: "mistborn-final-empire", evidenceIds: ["e1"] }],
  evidence: [{ id: "e1", workId: "mistborn-final-empire" }],
});

test("accepts claim evidence scoped to the same work", () => {
  assert.equal(validateClaimWorkScope(valid()).ok, true);
});

test("rejects evidence from another work", () => {
  const b = valid();
  b.evidence[0].workId = "well-of-ascension";
  assert.equal(validateClaimWorkScope(b).code, "cross_work_evidence");
});

test("rejects missing scope, duplicate IDs, and orphan evidence", () => {
  const b = valid(); delete b.claims[0].workId;
  assert.equal(validateClaimWorkScope(b).code, "invalid_claim_scope");
  const c = valid(); c.evidence.push({ id: "e1", workId: "mistborn-final-empire" });
  assert.equal(validateClaimWorkScope(c).code, "duplicate_evidence_id");
  const d = valid(); d.evidence.push({ id: "e2", workId: "mistborn-final-empire" });
  assert.equal(validateClaimWorkScope(d).code, "orphan_evidence");
});

test("fails closed on sparse collections and hostile objects", () => {
  const b = valid(); b.claims = Array(1);
  assert.equal(validateClaimWorkScope(b).code, "sparse_claims");
  const hostile = new Proxy({}, { get() { throw new Error("blocked"); } });
  assert.equal(validateClaimWorkScope(hostile).code, "inspection_failed");
});
