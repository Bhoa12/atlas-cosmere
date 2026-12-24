import test from "node:test";
import assert from "node:assert/strict";
import { captureReadingFence, checkPublicationFence } from "./reading-publication-fence.mjs";

const snapshot = () => ({
  readerId: "reader-test",
  bookId: "book-test",
  editionId: "edition-test",
  manifestDigest: "sha256:manifest",
  progressRevision: 7,
  chapterOrdinal: 12,
  authorizationRevision: 3,
  sourceCatalogRevision: 5,
  evidenceSetDigest: "sha256:evidence-set"
});

test("allows publication when the complete authorization context is unchanged", () => {
  const fence = captureReadingFence(snapshot());
  assert.deepEqual(checkPublicationFence(fence, snapshot()), {
    allowed: true, code: "publication_context_unchanged"
  });
});

test("rejects publication after progress revision changes", () => {
  const fence = captureReadingFence(snapshot());
  const current = snapshot();
  current.progressRevision++;
  assert.equal(checkPublicationFence(fence, current).code, "publication_context_changed");
});

test("rejects publication after chapter advances within the same revision", () => {
  const fence = captureReadingFence(snapshot());
  const current = snapshot();
  current.chapterOrdinal++;
  assert.equal(checkPublicationFence(fence, current).allowed, false);
});

test("rejects changed edition, manifest, book, or reader", () => {
  const fence = captureReadingFence(snapshot());
  for (const key of ["editionId", "manifestDigest", "bookId", "readerId"]) {
    const current = snapshot();
    current[key] += "-changed";
    assert.equal(checkPublicationFence(fence, current).code, "publication_context_changed");
  }
});

test("rejects changed spoiler policy or source catalogue revisions", () => {
  const fence = captureReadingFence(snapshot());
  for (const key of ["authorizationRevision", "sourceCatalogRevision"]) {
    const current = snapshot();
    current[key]++;
    assert.equal(checkPublicationFence(fence, current).code, "publication_context_changed");
  }
});

test("rejects a changed authorized evidence set", () => {
  const fence = captureReadingFence(snapshot());
  const current = snapshot();
  current.evidenceSetDigest = "sha256:other-evidence-set";
  assert.equal(checkPublicationFence(fence, current).code, "publication_context_changed");
});

test("rejects missing and malformed snapshots without throwing at publication time", () => {
  const fence = captureReadingFence(snapshot());
  assert.deepEqual(checkPublicationFence(fence, null), {
    allowed: false, code: "invalid_reading_state"
  });
  assert.throws(() => captureReadingFence({}), /invalid_snapshot/);
});

test("rejects accessor-backed fields", () => {
  const hostile = snapshot();
  Object.defineProperty(hostile, "chapterOrdinal", { get() { return 12; } });
  assert.throws(() => captureReadingFence(hostile), /invalid_snapshot/);
});

test("captured fence is immutable", () => {
  const fence = captureReadingFence(snapshot());
  assert.equal(Object.isFrozen(fence), true);
  assert.throws(() => { fence.chapterOrdinal = 99; }, TypeError);
});
