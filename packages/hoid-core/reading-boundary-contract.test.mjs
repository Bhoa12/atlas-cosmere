import test from "node:test";
import assert from "node:assert/strict";
import { validateReadingBoundary, sameReadingBoundary, isLocatorWithinBoundary } from "./reading-boundary-contract.mjs";

const valid = Object.freeze({
  subjectId: "reader-1", workId: "the-final-empire", editionId: "epub-es-v1",
  revision: "rev-7", completedUnit: 12, unitCount: 48
});

test("accepts a trusted edition-scoped progress snapshot", () => {
  const r = validateReadingBoundary(valid);
  assert.equal(r.ok, true);
  assert.equal(r.snapshot.completedUnit, 12);
  assert.equal(Object.isFrozen(r.snapshot), true);
});

test("rejects client-controlled spoiler and chapter aliases", () => {
  assert.equal(validateReadingBoundary({ ...valid, allowSpoilers: true }).code, "unknown_snapshot_field");
  assert.equal(validateReadingBoundary({ ...valid, chapter: 40 }).code, "unknown_snapshot_field");
});

test("rejects accessor-backed values without executing getters", () => {
  let invoked = false;
  const hostile = { ...valid };
  Object.defineProperty(hostile, "completedUnit", { enumerable: true, get() { invoked = true; return 48; } });
  assert.equal(validateReadingBoundary(hostile).code, "accessor_not_allowed");
  assert.equal(invoked, false);
});

test("rejects invalid identity, revision and numeric bounds", () => {
  assert.equal(validateReadingBoundary({ ...valid, editionId: "" }).code, "invalid_identity");
  assert.equal(validateReadingBoundary({ ...valid, revision: 3 }).code, "invalid_identity");
  assert.equal(validateReadingBoundary({ ...valid, completedUnit: -1 }).code, "invalid_reading_boundary");
  assert.equal(validateReadingBoundary({ ...valid, completedUnit: 49 }).code, "invalid_reading_boundary");
  assert.equal(validateReadingBoundary({ ...valid, unitCount: 0 }).code, "invalid_reading_boundary");
});

test("requires plain records and rejects arrays", () => {
  assert.equal(validateReadingBoundary([]).code, "invalid_snapshot");
  assert.equal(validateReadingBoundary(new Date()).code, "invalid_snapshot");
});

test("detects progress advancement during generation", () => {
  assert.equal(sameReadingBoundary(valid, { ...valid, completedUnit: 13, revision: "rev-8" }), false);
});

test("detects edition and reader changes", () => {
  assert.equal(sameReadingBoundary(valid, { ...valid, editionId: "epub-en-v2" }), false);
  assert.equal(sameReadingBoundary(valid, { ...valid, subjectId: "reader-2" }), false);
  assert.equal(sameReadingBoundary(valid, { ...valid }), true);
});

test("allows a locator only in the same work, edition and completed unit range", () => {
  assert.equal(isLocatorWithinBoundary({ workId: valid.workId, editionId: valid.editionId, unit: 12 }, valid), true);
  assert.equal(isLocatorWithinBoundary({ workId: valid.workId, editionId: valid.editionId, unit: 13 }, valid), false);
  assert.equal(isLocatorWithinBoundary({ workId: valid.workId, editionId: "other-edition", unit: 2 }, valid), false);
  assert.equal(isLocatorWithinBoundary({ workId: "other-work", editionId: valid.editionId, unit: 2 }, valid), false);
});

test("fails closed for malformed snapshots and locators", () => {
  assert.equal(sameReadingBoundary(valid, { ...valid, completedUnit: NaN }), false);
  assert.equal(isLocatorWithinBoundary({ workId: valid.workId, editionId: valid.editionId, unit: 1 }, { ...valid, chapter: 1 }), false);
});
