import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceScope } from "./evidenceScopeGate.mjs";

const progress = { workId: "work-a", editionId: "edition-1", boundaryMapVersion: "map-3", progressRevision: "rev-8", boundaryOrdinal: 12 };
const evidence = { workId: "work-a", editionId: "edition-1", boundaryMapVersion: "map-3", sourceId: "source-1", locatorId: "loc-4", evidenceRevision: "ev-2", startOrdinal: 8, endOrdinal: 12 };

test("allows evidence wholly within the reader boundary", () => {
  assert.equal(authorizeEvidenceScope(progress, evidence).allowed, true);
});

test("rejects evidence extending beyond reader progress", () => {
  assert.equal(authorizeEvidenceScope(progress, { ...evidence, endOrdinal: 13 }).reason, "beyond_reader_boundary");
});

test("rejects work, edition, and map mismatches", () => {
  for (const patch of [{ workId: "other" }, { editionId: "other" }, { boundaryMapVersion: "other" }]) {
    assert.equal(authorizeEvidenceScope(progress, { ...evidence, ...patch }).reason, "scope_mismatch");
  }
});

test("rejects malformed or reversed intervals", () => {
  assert.equal(authorizeEvidenceScope(progress, { ...evidence, startOrdinal: 13, endOrdinal: 12 }).reason, "invalid_interval");
  assert.equal(authorizeEvidenceScope(progress, { ...evidence, endOrdinal: 1.5 }).reason, "invalid_interval");
});

test("rejects accessor fields without executing them", () => {
  let invoked = false;
  const hostile = { ...evidence };
  Object.defineProperty(hostile, "endOrdinal", { get() { invoked = true; return 1; } });
  assert.equal(authorizeEvidenceScope(progress, hostile).allowed, false);
  assert.equal(invoked, false);
});

test("rejects missing source identity and exotic prototypes", () => {
  const { sourceId, ...missing } = evidence;
  assert.equal(authorizeEvidenceScope(progress, missing).allowed, false);
  assert.equal(authorizeEvidenceScope(progress, Object.create({ ...evidence })).allowed, false);
});
