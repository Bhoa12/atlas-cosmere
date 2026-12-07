import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByBoundary } from "../../src/hoid/security/authorizeEvidenceByBoundary.mjs";

test("authorizes only evidence at or before each work's confirmed boundary", () => {
  const result = authorizeEvidenceByBoundary({
    progress: [{ workId: "mistborn-1", maxBoundary: 42 }],
    evidence: [
      { id: "safe", workId: "mistborn-1", boundaryOrdinal: 42 },
      { id: "later", workId: "mistborn-1", boundaryOrdinal: 43 },
      { id: "other-work", workId: "elantris", boundaryOrdinal: 1 },
    ],
  });
  assert.deepEqual(result.authorized.map(x => x.id), ["safe"]);
  assert.deepEqual(result.rejected.map(x => x.id), ["later", "other-work"]);
});

test("fails closed on duplicate or sparse progress", () => {
  const duplicate = authorizeEvidenceByBoundary({
    progress: [
      { workId: "a", maxBoundary: 1 },
      { workId: "a", maxBoundary: 2 },
    ],
    evidence: [{ workId: "a", boundaryOrdinal: 1 }],
  });
  assert.equal(duplicate.reason, "invalid_progress");
  assert.deepEqual(duplicate.authorized, []);

  const sparse = [];
  sparse.length = 1;
  const missing = authorizeEvidenceByBoundary({
    progress: sparse,
    evidence: [{ workId: "a", boundaryOrdinal: 0 }],
  });
  assert.equal(missing.reason, "sparse_progress");
  assert.deepEqual(missing.authorized, []);
});

test("rejects malformed boundary ordinals", () => {
  const result = authorizeEvidenceByBoundary({
    progress: [{ workId: "a", maxBoundary: 2 }],
    evidence: [
      { workId: "a", boundaryOrdinal: -1 },
      { workId: "a", boundaryOrdinal: 1.5 },
      { workId: "a", boundaryOrdinal: Number.MAX_SAFE_INTEGER + 1 },
    ],
  });
  assert.equal(result.authorized.length, 0);
  assert.equal(result.rejected.length, 3);
});
