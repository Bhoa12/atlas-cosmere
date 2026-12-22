import test from "node:test";
import assert from "node:assert/strict";
import { retrieveAuthorizedEvidenceHandles } from "./authorized-evidence-repository.mjs";

function fixture(overrides = {}) {
  const source = {
    source_id: "private-edition-a",
    source_kind: "private_edition",
    work_ids: ["mistborn-final-empire"],
    edition_ids: ["edition-es-a"],
    spoiler_scope: "work_specific",
    spoiler_level: "minor",
    admission_state: "approved",
    lineage_ids: [],
    policy_version: "policy-v1",
    max_reading_unit: 8,
  };
  const registry = new Map([[source.source_id, source]]);
  const evidenceIndex = new Map([[source.source_id, ["ev-001", "ev-002"]]]);
  const calls = [];
  const store = {
    async readSourceHandles(args) {
      calls.push(args);
      return { revision: "index-r7", handles: ["ev-001", "ev-002"] };
    },
  };
  return {
    calls,
    request: {
      requiredSourceIds: ["private-edition-a"],
      requestedSourceIds: ["private-edition-a"],
      registry,
      evidenceIndex,
      grant: {
        readerId: "reader-a",
        workId: "mistborn-final-empire",
        editionId: "edition-es-a",
        maxReadingUnit: 8,
        policyVersion: "policy-v1",
      },
      currentPolicyVersion: "policy-v1",
      store,
      expectedIndexRevision: "index-r7",
      ...overrides,
    },
  };
}

test("returns only opaque handles after source authorization", async () => {
  const { request, calls } = fixture();
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.equal(result.allowed, true);
  assert.deepEqual(result.evidenceIds, ["ev-001", "ev-002"]);
  assert.equal(result.indexRevision, "index-r7");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].editionId, "edition-es-a");
});

test("does not call persistence when the source is quarantined", async () => {
  const { request, calls } = fixture();
  request.registry.get("private-edition-a").admission_state = "quarantined";
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.equal(result.allowed, false);
  assert.equal(calls.length, 0);
});

test("rejects a stale persisted index revision", async () => {
  const { request } = fixture();
  request.store.readSourceHandles = async () => ({ revision: "index-r6", handles: ["ev-001"] });
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.deepEqual(result, { allowed: false, reason: "evidence_index_revision_mismatch" });
});

test("fails closed when the evidence store is unavailable", async () => {
  const { request } = fixture();
  request.store.readSourceHandles = async () => { throw new Error("offline"); };
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.deepEqual(result, { allowed: false, reason: "evidence_store_unavailable" });
});

test("rejects duplicate handles returned by persistence", async () => {
  const { request } = fixture();
  request.store.readSourceHandles = async () => ({ revision: "index-r7", handles: ["ev-001", "ev-001"] });
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.deepEqual(result, { allowed: false, reason: "invalid_persisted_evidence_handles" });
});

test("rejects an invalid reader grant before touching persistence", async () => {
  const { request, calls } = fixture();
  request.grant = { readerId: "reader-a", workId: "mistborn-final-empire", editionId: "edition-es-a",
    maxReadingUnit: 8, policyVersion: "policy-v1", isAdmin: true };
  const result = await retrieveAuthorizedEvidenceHandles(request);
  assert.equal(result.allowed, false);
  assert.equal(calls.length, 0);
});
