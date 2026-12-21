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

test("rejects completed positions not included in completedThrough", () => {
  assert.equal(createReaderSnapshot("reader-1", {
    ...progress, positionStatus: "completed", completedThrough: 12, positionChapter: 13,
  }).reason, "INCONSISTENT_PROGRESS");
});

test("rejects inconsistent progress records", () => {
  assert.equal(createReaderSnapshot("reader-1", {
    ...progress, completedThrough: 13, positionStatus: "in_progress",
  }).reason, "INCONSISTENT_PROGRESS");
});

test("rejects symbol, unknown and accessor properties without executing getters", () => {
  const symbolRecord = { ...progress, [Symbol("extra")]: true };
  assert.equal(createReaderSnapshot("reader-1", symbolRecord).reason, "INVALID_PROGRESS_RECORD");
  const getterRecord = { ...progress };
  let invoked = false;
  Object.defineProperty(getterRecord, "workId", {
    enumerable: true, get() { invoked = true; return progress.workId; },
  });
  assert.equal(createReaderSnapshot("reader-1", getterRecord).reason, "INVALID_PROGRESS_RECORD");
  assert.equal(invoked, false);
  assert.equal(createReaderSnapshot("reader-1", { ...progress, unexpected: true }).reason,
    "INVALID_PROGRESS_RECORD");
});

test("publishes only when authoritative revision and scope are unchanged", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.deepEqual(checkPublicationRevision(snapshot, {
    readerId: progress.readerId, revision: progress.revision,
    workId: progress.workId, editionId: progress.editionId,
  }), { publish: true });
  assert.equal(checkPublicationRevision(snapshot, {
    readerId: progress.readerId, revision: 8,
    workId: progress.workId, editionId: progress.editionId,
  }).reason, "PROGRESS_REVISION_CHANGED");
  assert.equal(checkPublicationRevision(snapshot, {
    readerId: progress.readerId, revision: 7,
    workId: progress.workId, editionId: "edition-b",
  }).reason, "PROGRESS_SCOPE_CHANGED");
});

test("fails closed when progress cannot be re-read", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  assert.equal(checkPublicationRevision(snapshot, null).reason, "PROGRESS_UNAVAILABLE");
});

test("rejects caller-forged snapshots even when their fields look valid", () => {
  const forged = Object.freeze({ ...progress });
  assert.equal(authorizeEvidence(forged, {
    evidenceId: "ev-forged", workId: progress.workId,
    editionId: progress.editionId, chapter: 1,
  }).reason, "UNTRUSTED_SNAPSHOT");
  assert.equal(checkPublicationRevision(forged, {
    readerId: progress.readerId, revision: progress.revision,
    workId: progress.workId, editionId: progress.editionId,
  }).reason, "UNTRUSTED_SNAPSHOT");
});

test("rejects revoked evidence proxies without throwing", () => {
  const snapshot = createReaderSnapshot("reader-1", progress).snapshot;
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.equal(authorizeEvidence(snapshot, proxy).reason, "INVALID_INPUT");
});
