import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";

const progress = { workId: "mistborn-era1-edition-a", chapterOrdinal: 7 };

test("allows evidence at or before the reader's verified chapter", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: { workId: progress.workId, chapterOrdinal: 7 } }),
    { allowed: true, reason: "within_progress" });
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: { workId: progress.workId, chapterOrdinal: 2 } }).allowed, true);
});

test("denies evidence beyond progress", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: { workId: progress.workId, chapterOrdinal: 8 } }),
    { allowed: false, reason: "beyond_progress" });
});

test("denies cross-work evidence even when ordinal is lower", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: { workId: "another-book", chapterOrdinal: 1 } }),
    { allowed: false, reason: "different_work" });
});

test("fails closed for missing or unverified ordinals", () => {
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: { workId: progress.workId } }).allowed, false);
  assert.equal(authorizeEvidenceByProgress({ progress: {}, evidence: {} }).allowed, false);
});

test("rejects arrays and exotic objects", () => {
  assert.equal(authorizeEvidenceByProgress({ progress: [], evidence: {} }).allowed, false);
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: new Date() }).allowed, false);
});
