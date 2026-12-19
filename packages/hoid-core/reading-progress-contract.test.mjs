import test from "node:test";
import assert from "node:assert/strict";
import { createProgressSnapshot, authorizeUnitEvidence, evaluateProgressAdvance } from "./reading-progress-contract.mjs";

const snapshot = () => createProgressSnapshot({
  readerId: "reader-1", workId: "mistborn-era1-book1", editionId: "es-edition-a",
  revision: 4, completedThrough: 12, currentUnitId: "chapter-13", currentUnitOrdinal: 13
});

test("opened current chapter does not count as completed", () => {
  assert.equal(snapshot().completedThrough, 12);
  assert.equal(authorizeUnitEvidence(snapshot(), { workId:"mistborn-era1-book1", editionId:"es-edition-a", unitOrdinal:13 }).reason, "unit_not_completed");
});
test("allows evidence at or before completed boundary", () => {
  assert.equal(authorizeUnitEvidence(snapshot(), { workId:"mistborn-era1-book1", editionId:"es-edition-a", unitOrdinal:12 }).allowed, true);
});
test("rejects evidence from another work", () => {
  assert.equal(authorizeUnitEvidence(snapshot(), { workId:"other", editionId:"es-edition-a", unitOrdinal:2 }).reason, "different_work");
});
test("rejects evidence from another edition", () => {
  assert.equal(authorizeUnitEvidence(snapshot(), { workId:"mistborn-era1-book1", editionId:"translation-b", unitOrdinal:2 }).reason, "different_edition");
});
test("rejects malformed or negative progress", () => {
  assert.throws(() => createProgressSnapshot({ readerId:"r", workId:"w", editionId:"e", revision:0, completedThrough:-1 }));
});
test("rejects a current unit at or behind completed boundary", () => {
  assert.throws(() => createProgressSnapshot({ readerId:"r", workId:"w", editionId:"e", revision:0, completedThrough:4, currentUnitOrdinal:4 }));
});
test("rejects stale compare-and-swap revision", () => {
  assert.equal(evaluateProgressAdvance(snapshot(), { expectedRevision:3, workId:"mistborn-era1-book1", editionId:"es-edition-a", completedThrough:13 }).reason, "revision_conflict");
});
test("rejects progress rollback", () => {
  assert.equal(evaluateProgressAdvance(snapshot(), { expectedRevision:4, workId:"mistborn-era1-book1", editionId:"es-edition-a", completedThrough:11 }).reason, "progress_cannot_move_backwards");
});
test("advances progress with a new revision", () => {
  assert.deepEqual(evaluateProgressAdvance(snapshot(), { expectedRevision:4, workId:"mistborn-era1-book1", editionId:"es-edition-a", completedThrough:13 }), { allowed:true, changed:true, nextRevision:5, completedThrough:13 });
});
test("does not increment revision for an idempotent update", () => {
  assert.deepEqual(evaluateProgressAdvance(snapshot(), { expectedRevision:4, workId:"mistborn-era1-book1", editionId:"es-edition-a", completedThrough:12 }), { allowed:true, changed:false, nextRevision:4 });
});
