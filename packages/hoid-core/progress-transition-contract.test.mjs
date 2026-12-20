import test from "node:test";
import assert from "node:assert/strict";
import {
  validateProgressSnapshot,
  validateProgressTransition
} from "./progress-transition-contract.mjs";

const current = Object.freeze({
  subjectId: "reader-a",
  workId: "mistborn-final-empire",
  editionId: "epub-es-v1",
  revision: "rev-10",
  version: 10,
  completedUnit: 12,
  unitCount: 48
});
const next = (overrides = {}) => ({ ...current, revision: "rev-11", version: 11,
  completedUnit: 13, ...overrides });

test("accepts a valid forward progress transition", () => {
  const result = validateProgressTransition(current, next());
  assert.equal(result.ok, true);
  assert.equal(result.transition.expectedVersion, 10);
  assert.equal(result.transition.nextVersion, 11);
  assert.equal(result.transition.toUnit, 13);
});

test("accepts an unchanged reading position when the revision advances", () => {
  assert.equal(validateProgressTransition(current, next({ completedUnit: 12 })).ok, true);
});

test("rejects progress regression", () => {
  assert.equal(validateProgressTransition(current, next({ completedUnit: 11 })).code,
    "progress_regression");
});

test("rejects skipped versions and replayed transitions", () => {
  assert.equal(validateProgressTransition(current, next({ version: 12 })).code,
    "version_not_sequential");
  assert.equal(validateProgressTransition(current, { ...current }).code,
    "version_not_sequential");
});

test("rejects a reused revision token", () => {
  assert.equal(validateProgressTransition(current, next({ revision: current.revision })).code,
    "revision_not_rotated");
});

test("rejects subject, work, or edition changes", () => {
  assert.equal(validateProgressTransition(current, next({ subjectId: "reader-b" })).code,
    "subject_changed");
  assert.equal(validateProgressTransition(current, next({ workId: "elantris" })).code,
    "work_changed");
  assert.equal(validateProgressTransition(current, next({ editionId: "epub-en-v1" })).code,
    "edition_changed");
});

test("rejects a changed edition structure", () => {
  assert.equal(validateProgressTransition(current, next({ unitCount: 49 })).code,
    "edition_structure_changed");
});

test("rejects invalid snapshots and unknown client-controlled fields", () => {
  assert.equal(validateProgressSnapshot({ ...current, spoilerOverride: true }).code,
    "unknown_snapshot_field");
  assert.equal(validateProgressTransition(null, next()).code, "invalid_transition_snapshot");
});

test("does not execute getters while validating", () => {
  let invoked = false;
  const hostile = { ...current };
  Object.defineProperty(hostile, "revision", {
    enumerable: true,
    get() { invoked = true; return "rev-10"; }
  });
  assert.equal(validateProgressSnapshot(hostile).code, "accessor_not_allowed");
  assert.equal(invoked, false);
});
