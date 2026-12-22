import test from "node:test";
import assert from "node:assert/strict";
import { authorizeSourceForEvidence, resolveSourceLineage, validateSourceRecord } from "./source-admission-policy.mjs";

const base = (overrides = {}) => ({
  source_id: "s1", source_kind: "private_edition", work_ids: ["mistborn-final-empire"],
  spoiler_scope: "work_specific", spoiler_level: "minor", admission_state: "approved",
  lineage_ids: [], policy_version: "spoiler-policy-v1", max_reading_unit: 8, ...overrides,
});
const grant = (overrides = {}) => ({
  readerId: "reader-a", workId: "mistborn-final-empire", editionId: "edition-1",
  maxReadingUnit: 8, policyVersion: "spoiler-policy-v1", ...overrides,
});

test("validates source records and rejects unknown spoiler classification", () => {
  assert.equal(validateSourceRecord(base()).valid, true);
  assert.deepEqual(validateSourceRecord(base({ spoiler_scope: "unknown" })), {
    valid: false, reason: "unknown_spoiler_classification",
  });
});

test("allows an approved source within the reader's exact work and reading boundary", () => {
  const registry = new Map([["s1", base()]]);
  assert.equal(authorizeSourceForEvidence({
    sourceId: "s1", registry, grant: grant(), currentPolicyVersion: "spoiler-policy-v1",
  }).allowed, true);
});

test("quarantine propagates through derived sources before retrieval", () => {
  const root = base({ source_id: "root", admission_state: "quarantined" });
  const derived = base({ source_id: "summary-1", lineage_ids: ["root"] });
  const registry = new Map([["root", root], ["summary-1", derived]]);
  const result = authorizeSourceForEvidence({
    sourceId: "summary-1", registry, grant: grant(), currentPolicyVersion: "spoiler-policy-v1",
  });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "quarantined_ancestor");
});

test("denies missing lineage records and lineage cycles", () => {
  const missing = new Map([["s1", base({ lineage_ids: ["absent"] })]]);
  assert.equal(resolveSourceLineage("s1", missing).reason, "missing_lineage_record");
  const a = base({ source_id: "a", lineage_ids: ["b"] });
  const b = base({ source_id: "b", lineage_ids: ["a"] });
  assert.equal(resolveSourceLineage("a", new Map([["a", a], ["b", b]])).reason, "lineage_cycle");
});

test("denies cross-work, metadata-only, mismatched-work and stale-policy sources", () => {
  const cases = [
    [base({ spoiler_scope: "cross_work" }), grant(), "cross_work_source_requires_separate_review"],
    [base({ spoiler_level: "metadata_only" }), grant(), "metadata_is_not_evidence"],
    [base({ work_ids: ["elantris"] }), grant(), "work_scope_mismatch"],
    [base(), grant(), "policy_version_mismatch", "spoiler-policy-v2"],
  ];
  for (const [source, readerGrant, reason, policy = "spoiler-policy-v1"] of cases) {
    const result = authorizeSourceForEvidence({
      sourceId: "s1", registry: new Map([["s1", source]]),
      grant: readerGrant, currentPolicyVersion: policy,
    });
    assert.equal(result.allowed, false);
    assert.equal(result.reason, reason);
  }
});

test("inherits cross-work scope and policy-version mismatch from ancestors", () => {
  const crossWorkRoot = base({ source_id: "root", spoiler_scope: "cross_work" });
  const derived = base({ source_id: "derived", lineage_ids: ["root"] });
  const crossResult = authorizeSourceForEvidence({
    sourceId: "derived", registry: new Map([["root", crossWorkRoot], ["derived", derived]]),
    grant: grant(), currentPolicyVersion: "spoiler-policy-v1",
  });
  assert.equal(crossResult.reason, "cross_work_source_requires_separate_review");

  const staleRoot = base({ source_id: "root", policy_version: "spoiler-policy-old" });
  const staleResult = authorizeSourceForEvidence({
    sourceId: "derived", registry: new Map([["root", staleRoot], ["derived", derived]]),
    grant: grant(), currentPolicyVersion: "spoiler-policy-v1",
  });
  assert.equal(staleResult.reason, "source_policy_version_mismatch");
});

test("denies evidence whose reading boundary exceeds the reader's progress", () => {
  const result = authorizeSourceForEvidence({
    sourceId: "s1", registry: new Map([["s1", base({ max_reading_unit: 9 })]]),
    grant: grant({ maxReadingUnit: 8 }), currentPolicyVersion: "spoiler-policy-v1",
  });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "source_exceeds_reading_boundary");
});
