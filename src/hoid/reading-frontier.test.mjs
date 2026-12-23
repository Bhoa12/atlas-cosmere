import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidence, canReleaseAnswer } from "./reading-frontier.mjs";

const frontier = Object.freeze({
  workId: "mistborn-final-empire", editionId: "edition-a",
  manifestRevision: 4, maxUnitOrdinal: 12, progressRevision: 9
});
const evidence = (overrides = {}) => ({
  id: "ev-1", workId: frontier.workId, editionId: frontier.editionId,
  manifestRevision: 4, unitOrdinal: 12, admission: "admitted",
  provenance: "directly_observed", ...overrides
});

test("allows evidence at the exact authorized frontier", () => {
  assert.equal(authorizeEvidence(frontier, evidence()).allowed, true);
});
test("blocks the first unit after the frontier", () => {
  assert.equal(authorizeEvidence(frontier, evidence({ unitOrdinal: 13 })).code, "BEYOND_READING_FRONTIER");
});
test("isolates works and editions", () => {
  assert.equal(authorizeEvidence(frontier, evidence({ workId: "other" })).code, "WORK_MISMATCH");
  assert.equal(authorizeEvidence(frontier, evidence({ editionId: "edition-b" })).code, "EDITION_MISMATCH");
});
test("blocks stale manifests and quarantined sources", () => {
  assert.equal(authorizeEvidence(frontier, evidence({ manifestRevision: 3 })).code, "MANIFEST_MISMATCH");
  assert.equal(authorizeEvidence(frontier, evidence({ admission: "quarantined" })).code, "SOURCE_NOT_ADMITTED");
});
test("does not promote unverified claims into evidence", () => {
  assert.equal(authorizeEvidence(frontier, evidence({ provenance: "unverified" })).code, "PROVENANCE_NOT_USABLE");
});
test("fails closed on malformed ordinals and missing fields", () => {
  assert.equal(authorizeEvidence(frontier, evidence({ unitOrdinal: -1 })).code, "INVALID_UNIT_ORDINAL");
  assert.equal(authorizeEvidence(frontier, { id: "incomplete" }).code, "INVALID_EVIDENCE");
});
test("rejects a release after progress changes during generation", () => {
  const current = { ...frontier, progressRevision: 10 };
  assert.equal(canReleaseAnswer(frontier, current).code, "SNAPSHOT_CHANGED");
});
test("accepts release only when work, edition and both revisions still match", () => {
  assert.equal(canReleaseAnswer(frontier, { ...frontier }).allowed, true);
});
