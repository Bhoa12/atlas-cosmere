import test from "node:test";
import assert from "node:assert/strict";
import { safeAuthorizeEvidenceByBoundary } from "../../src/hoid/security/safeAuthorizeEvidenceByBoundary.mjs";

test("contains proxy inspection failures and releases no evidence", () => {
  const hostileProgress = new Proxy([], {
    getPrototypeOf() { throw new Error("blocked"); },
  });
  const result = safeAuthorizeEvidenceByBoundary({
    progress: hostileProgress,
    evidence: [{ workId: "a", boundaryOrdinal: 0 }],
  });
  assert.deepEqual(result, {
    authorized: [],
    rejected: [],
    reason: "inspection_failed",
  });
});

test("contains throwing array accessors and fails closed", () => {
  const progress = [{ workId: "a", maxBoundary: 1 }];
  const evidence = [];
  evidence.length = 1;
  Object.defineProperty(evidence, "0", {
    get() { throw new Error("blocked"); },
    enumerable: true,
    configurable: true,
  });
  const result = safeAuthorizeEvidenceByBoundary({ progress, evidence });
  assert.deepEqual(result, {
    authorized: [],
    rejected: [],
    reason: "inspection_failed",
  });
});

test("preserves ordinary gate decisions", () => {
  const result = safeAuthorizeEvidenceByBoundary({
    progress: [{ workId: "a", maxBoundary: 2 }],
    evidence: [{ workId: "a", boundaryOrdinal: 2 }, { workId: "a", boundaryOrdinal: 3 }],
  });
  assert.equal(result.authorized.length, 1);
  assert.equal(result.rejected.length, 1);
  assert.equal(result.reason, "some_rejected");
});
