import test from "node:test";
import assert from "node:assert/strict";
import {
  createReaderSnapshot,
  authorizeEvidence,
  checkPublicationRevision,
} from "./reader-progress-guard.mjs";

const progress = {
  readerId: "reader-1",
  revision: 7,
  workId: "mistborn-final-empire",
  editionId: "es-edition-a",
  completedThrough: 12,
  positionChapter: 13,
  positionStatus: "in_progress",
};

test("creates an immutable snapshot for the authenticated reader", () => {
  const result = createReaderSnapshot("reader-1", progress);
  assert.equal(result.ok, true);
  assert.equal(Object.isFrozen(result.snapshot), true);
});

test("fails closed when authentication is missing or reader differs", () => {
  assert.equal(createReaderSnapshot("", progress).reason, "UNAUTHENTICATED");
  assert.equal(createReaderSnapshot("reader-2", progress).reason, "READER_MISMATCH");
});

test("does not treat an opened or in-progress chapter as completed", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.equal(authorizeEvidence(snapshot, {
    evidenceId: "ev-13", workId: progress.workId,
    editionId: progress.editionId, chapter: 13,
  }).reason, "SPOILER_BOUNDARY");
});

test("allows evidence from explicitly completed chapters", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.deepEqual(authorizeEvidence(snapshot, {
    evidenceId: "ev-12", workId: progress.workId,
    editionId: progress.editionId, chapter: 12,
  }), { authorized: true, evidenceId: "ev-12" });
});

test("rejects evidence from another work or edition", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.equal(authorizeEvidence(snapshot, {
    evidenceId: "ev-x", workId: "other", editionId: progress.editionId, chapter: 2,
  }).reason, "WORK_MISMATCH");
  assert.equal(authorizeEvidence(snapshot, {
    evidenceId: "ev-x", workId: progress.workId, editionId: "other-edition", chapter: 2,
  }).reason, "EDITION_MISMATCH");
});

test("rejects a completed position not included in completedThrough", () => {\n  assert.equal(createReaderSnapshot("reader-1", {\n    ...progress, positionStatus: "completed", completedThrough: 12, positionChapter: 13,\n  }).reason, "INCONSISTENT_PROGRESS");\n});\n\ntest("rejects inconsistent progress records", () => {
  assert.equal(createReaderSnapshot("reader-1", {
    ...progress, completedThrough: 13, positionStatus: "in_progress",
  }).reason, "INCONSISTENT_PROGRESS");
});

test("publishes only when the authoritative revision and scope are unchanged", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.deepEqual(checkPublicationRevision(snapshot, progress), { publish: true });
  assert.equal(checkPublicationRevision(snapshot, {
    ...progress, revision: 8,
  }).reason, "PROGRESS_REVISION_CHANGED");
  assert.equal(checkPublicationRevision(snapshot, {
    ...progress, editionId: "edition-b",
  }).reason, "PROGRESS_SCOPE_CHANGED");
});

test("fails closed when progress cannot be re-read", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.equal(checkPublicationRevision(snapshot, null).reason, "PROGRESS_UNAVAILABLE");
});
