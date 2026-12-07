import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByWorkProgress } from "../../src/hoid/security/authorizeEvidenceByWorkProgress.mjs";

test("authorizes only evidence at or before the limit for the same work", () => {
  const result = authorizeEvidenceByWorkProgress({
    progress: [{ workId: "work-a", maxChapter: 12 }],
    evidence: [
      { id: "safe", workId: "work-a", chapter: 12 },
      { id: "future", workId: "work-a", chapter: 13 },
      { id: "other-work", workId: "work-b", chapter: 1 }
    ]
  });
  assert.deepEqual(result.authorized.map(x => x.id), ["safe"]);
  assert.deepEqual(result.rejected.map(x => x.id), ["future", "other-work"]);
});

test("fails closed on duplicate or malformed progress", () => {
  const result = authorizeEvidenceByWorkProgress({
    progress: [{ workId: "a", maxChapter: 4 }, { workId: "a", maxChapter: 9 }],
    evidence: [{ workId: "a", chapter: 1 }]
  });
  assert.deepEqual(result.authorized, []);
  assert.equal(result.reason, "invalid_progress");
});

test("rejects malformed evidence without throwing", () => {
  const result = authorizeEvidenceByWorkProgress({
    progress: [{ workId: "a", maxChapter: 4 }],
    evidence: [null, { workId: "a", chapter: 1.5 }, { workId: "a", chapter: -1 }]
  });
  assert.equal(result.rejected.length, 3);
});
