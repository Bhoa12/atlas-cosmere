import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";

const progress = {
  workId: "mistborn-era1",
  editionId: "edition-a",
  manifestRevision: "manifest-7",
  chapterOrdinal: 7
};
const evidenceAt = (chapterOrdinal, overrides = {}) => ({
  workId: progress.workId,
  editionId: progress.editionId,
  manifestRevision: progress.manifestRevision,
  chapterOrdinal,
  ...overrides
});

test("allows evidence at or before the reader's verified chapter in the same edition and manifest", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(7) }),
    { allowed: true, reason: "within_progress" });
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(2) }).allowed, true);
});

test("denies evidence beyond progress", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(8) }),
    { allowed: false, reason: "beyond_progress" });
});

test("denies cross-work evidence even when ordinal is lower", () => {
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(1, { workId: "another-book" }) }),
    { allowed: false, reason: "different_work" });
});

test("denies evidence from a different edition or manifest revision", () => {
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(1, { editionId: "edition-b" }) }).reason,
    "different_edition");
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(1, { manifestRevision: "manifest-6" }) }).reason,
    "different_manifest");
});

test("fails closed for missing scope or unverified ordinals", () => {
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: { ...evidenceAt(1), manifestRevision: undefined } }).allowed, false);
  assert.equal(authorizeEvidenceByProgress({ progress: {}, evidence: {} }).allowed, false);
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: evidenceAt(-1) }).allowed, false);
});

test("rejects arrays and exotic objects", () => {
  assert.equal(authorizeEvidenceByProgress({ progress: [], evidence: {} }).allowed, false);
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: new Date() }).allowed, false);
});

test("does not execute accessors and rejects hostile proxies", () => {
  let invoked = false;
  const hostile = Object.defineProperty({}, "workId", {
    get() { invoked = true; return progress.workId; }
  });
  assert.equal(authorizeEvidenceByProgress({ progress, evidence: hostile }).allowed, false);
  assert.equal(invoked, false);

  const proxy = new Proxy({}, { getOwnPropertyDescriptor() { throw new Error("hostile"); } });
  assert.equal(authorizeEvidenceByProgress({ progress: proxy, evidence: evidenceAt(1) }).allowed, false);
});
