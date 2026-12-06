import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceForProgress } from "../../src/hoid/safety/authorizeEvidenceForProgress.mjs";

const sourceAccess = {
  ok: true, workId: "work-a", editionId: "edition-es", manifestRevision: "rev-1",
  sourceId: "source-1", verificationId: "verified-1"
};
const progress = {
  status: "resolved", workId: "work-a", editionId: "edition-es", revision: "rev-1",
  unitId: "chapter-4", ordinal: 4
};
const evidence = {
  evidenceId: "ev-1", workId: "work-a", editionId: "edition-es", manifestRevision: "rev-1",
  sourceId: "source-1", sourceVerificationId: "verified-1", unitId: "chapter-3", unitOrdinal: 3
};

test("authorizes evidence from the exact source at or before reader progress", () => {
  assert.equal(authorizeEvidenceForProgress({ sourceAccess, progress, evidence }).ok, true);
});

test("rejects evidence beyond the confirmed reading position", () => {
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess, progress, evidence: { ...evidence, unitId: "chapter-5", unitOrdinal: 5 }
  }).reason, "evidence-beyond-progress");
});

test("rejects evidence from another edition or manifest revision", () => {
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess, progress, evidence: { ...evidence, editionId: "edition-en" }
  }).reason, "evidence-source-mismatch");
});

test("rejects evidence detached from the verified source record", () => {
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess, progress, evidence: { ...evidence, sourceVerificationId: "unverified" }
  }).reason, "evidence-source-mismatch");
});

test("rejects unresolved progress and denied source access", () => {
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess, progress: { ...progress, status: "unresolved" }, evidence
  }).reason, "missing-or-unresolved-context");
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess: { ...sourceAccess, ok: false }, progress, evidence
  }).reason, "missing-or-unresolved-context");
});

test("fails closed on malformed ordinals", () => {
  assert.equal(authorizeEvidenceForProgress({
    sourceAccess, progress, evidence: { ...evidence, unitOrdinal: 4.5 }
  }).reason, "evidence-beyond-progress");
});
