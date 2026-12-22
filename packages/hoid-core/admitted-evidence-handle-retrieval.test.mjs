import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdmittedEvidenceHandles } from "./admitted-evidence-handle-retrieval.mjs";

const source = (overrides = {}) => ({
  source_id: "s1",
  source_kind: "private_edition",
  work_ids: ["mistborn-final-empire"],
  edition_ids: ["edition-1"],
  spoiler_scope: "work_specific",
  spoiler_level: "minor",
  admission_state: "approved",
  lineage_ids: [],
  policy_version: "spoiler-policy-v1",
  max_reading_unit: 8,
  ...overrides,
});
const grant = (overrides = {}) => ({
  readerId: "reader-a",
  workId: "mistborn-final-empire",
  editionId: "edition-1",
  maxReadingUnit: 8,
  policyVersion: "spoiler-policy-v1",
  ...overrides,
});
const request = (overrides = {}) => ({
  requiredSourceIds: ["s1"],
  requestedSourceIds: ["s1"],
  registry: new Map([["s1", source()]]),
  evidenceIndex: new Map([["s1", ["ev.chapter-1", "ev.chapter-2"]]]),
  grant: grant(),
  currentPolicyVersion: "spoiler-policy-v1",
  ...overrides,
});

test("returns only opaque handles after source authorization", () => {
  const result = resolveAdmittedEvidenceHandles(request());
  assert.equal(result.allowed, true);
  assert.deepEqual(result.evidenceIds, ["ev.chapter-1", "ev.chapter-2"]);
  assert.deepEqual(result.sourceIds, ["s1"]);
  assert.equal(Object.hasOwn(result, "text"), false);
});

test("denies a quarantined source before exposing any evidence handle", () => {
  const registry = new Map([["s1", source({ admission_state: "quarantined" })]]);
  const result = resolveAdmittedEvidenceHandles(request({ registry }));
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "quarantined_ancestor");
  assert.equal(Object.hasOwn(result, "evidenceIds"), false);
});

test("requires the complete source set; partial retrieval is denied", () => {
  const result = resolveAdmittedEvidenceHandles(request({
    requiredSourceIds: ["s1", "s2"],
    requestedSourceIds: ["s1"],
  }));
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "incomplete_required_source_set");
});

test("enforces exact edition and reading progress through source admission", () => {
  const wrongEdition = resolveAdmittedEvidenceHandles(request({
    grant: grant({ editionId: "edition-2" }),
  }));
  assert.equal(wrongEdition.reason, "edition_scope_mismatch");

  const tooFar = resolveAdmittedEvidenceHandles(request({
    grant: grant({ maxReadingUnit: 4 }),
  }));
  assert.equal(tooFar.reason, "source_exceeds_reading_boundary");
});

test("denies missing, malformed, or duplicate evidence handles", () => {
  const missing = resolveAdmittedEvidenceHandles(request({
    evidenceIndex: new Map(),
  }));
  assert.equal(missing.reason, "missing_or_invalid_evidence_handles");

  const malformed = resolveAdmittedEvidenceHandles(request({
    evidenceIndex: new Map([["s1", ["bad handle"]]]),
  }));
  assert.equal(malformed.reason, "missing_or_invalid_evidence_handles");

  const duplicate = resolveAdmittedEvidenceHandles(request({
    requiredSourceIds: ["s1", "s2"],
    requestedSourceIds: ["s1", "s2"],
    registry: new Map([["s1", source()], ["s2", source({ source_id: "s2" })]]),
    evidenceIndex: new Map([["s1", ["ev.shared"]], ["s2", ["ev.shared"]]]),
  }));
  assert.equal(duplicate.reason, "duplicate_evidence_handle");
});

test("rejects accessors and unexpected request fields without invoking getters", () => {
  let calls = 0;
  const hostile = request();
  Object.defineProperty(hostile, "grant", {
    enumerable: true,
    get() { calls += 1; return grant(); },
  });
  assert.equal(resolveAdmittedEvidenceHandles(hostile).allowed, false);
  assert.equal(calls, 0);
  assert.equal(resolveAdmittedEvidenceHandles({ ...request(), injected: true }).reason, "invalid_request");
});

test("rejects incompatible proxied Maps and overridden Map#get is bypassed", () => {
  const proxied = new Proxy(new Map([["s1", source()]]), {});
  assert.equal(resolveAdmittedEvidenceHandles(request({ registry: proxied })).reason, "invalid_trusted_index");

  class HostileMap extends Map {
    get() { throw new Error("overridden get must not run"); }
  }
  const registry = new HostileMap([["s1", source()]]);
  const result = resolveAdmittedEvidenceHandles(request({ registry }));
  assert.equal(result.allowed, true);
});

test("validates source lineage for every required source", () => {
  const root = source({ source_id: "root", admission_state: "quarantined" });
  const derived = source({ source_id: "s1", lineage_ids: ["root"] });
  const result = resolveAdmittedEvidenceHandles(request({
    registry: new Map([["root", root], ["s1", derived]]),
  }));
  assert.equal(result.reason, "quarantined_ancestor");
});
