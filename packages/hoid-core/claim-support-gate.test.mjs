import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimSupport } from "./claim-support-gate.mjs";

const context = { workId: "mistborn-final-empire", editionId: "edition-a", progressRevision: "r7" };
const evidenceById = {
  e1: { authorization: "allowed", workId: context.workId, editionId: context.editionId, progressRevision: "r7", unitId: "chapter-4", digest: "sha256:abc" }
};
const claims = [{ id: "c1", text: "A synthetic test claim.", evidenceIds: ["e1"] }];
const supported = { verifyClaim: async input => ({ decision: "supported", checkedEvidenceIds: input.evidence.map(x => x.id) }) };

test("accepts only an independently supported claim with exact evidence set", async () => {
  const result = await validateClaimSupport({ claims, evidenceById, context, verifier: supported });
  assert.equal(result.allowed, true);
  assert.deepEqual(result.audit[0].checkedEvidenceIds, ["e1"]);
});

test("fails closed when verifier reports insufficient support", async () => {
  const result = await validateClaimSupport({ claims, evidenceById, context, verifier: { verifyClaim: async () => ({ decision: "insufficient", checkedEvidenceIds: ["e1"] }) } });
  assert.equal(result.allowed, false);
});

test("rejects evidence from another work", async () => {
  const bad = { e1: { ...evidenceById.e1, workId: "other-work" } };
  const result = await validateClaimSupport({ claims, evidenceById: bad, context, verifier: supported });
  assert.equal(result.reason, "unauthorized-or-stale-evidence");
});

test("rejects stale progress revision", async () => {
  const bad = { e1: { ...evidenceById.e1, progressRevision: "r6" } };
  const result = await validateClaimSupport({ claims, evidenceById: bad, context, verifier: supported });
  assert.equal(result.allowed, false);
});

test("rejects duplicate evidence identifiers", async () => {
  const result = await validateClaimSupport({ claims: [{ ...claims[0], evidenceIds: ["e1", "e1"] }], evidenceById, context, verifier: supported });
  assert.equal(result.reason, "invalid-evidence-reference");
});

test("rejects duplicate claim identifiers", async () => {
  const result = await validateClaimSupport({ claims: [claims[0], claims[0]], evidenceById, context, verifier: supported });
  assert.equal(result.reason, "invalid-claim");
});

test("rejects verifier that omits an evidence item", async () => {
  const two = { ...evidenceById, e2: { ...evidenceById.e1, unitId: "chapter-5", digest: "sha256:def" } };
  const result = await validateClaimSupport({ claims: [{ ...claims[0], evidenceIds: ["e1", "e2"] }], evidenceById: two, context, verifier: { verifyClaim: async () => ({ decision: "supported", checkedEvidenceIds: ["e1"] }) } });
  assert.equal(result.allowed, false);
});

test("fails closed when verifier throws", async () => {
  const result = await validateClaimSupport({ claims, evidenceById, context, verifier: { verifyClaim: async () => { throw new Error("offline"); } } });
  assert.equal(result.reason, "verifier-unavailable");
});

test("rejects missing evidence and empty claim bundles", async () => {
  assert.equal((await validateClaimSupport({ claims, evidenceById: {}, context, verifier: supported })).allowed, false);
  assert.equal((await validateClaimSupport({ claims: [], evidenceById, context, verifier: supported })).allowed, false);
});

test("does not call verifier for unauthorized evidence", async () => {
  let called = false;
  const verifier = { verifyClaim: async () => { called = true; return { decision: "supported", checkedEvidenceIds: ["e1"] }; } };
  await validateClaimSupport({ claims, evidenceById: { e1: { ...evidenceById.e1, authorization: "unknown" } }, context, verifier });
  assert.equal(called, false);
});

test("rejects accessor-backed claims without invoking getters", async () => {
  let invoked = false;
  const hostileClaim = {};
  Object.defineProperty(hostileClaim, "id", { enumerable: true, get() { invoked = true; return "c1"; } });
  Object.defineProperty(hostileClaim, "text", { enumerable: true, value: "Synthetic" });
  Object.defineProperty(hostileClaim, "evidenceIds", { enumerable: true, value: ["e1"] });
  const result = await validateClaimSupport({ claims: [hostileClaim], evidenceById, context, verifier: supported });
  assert.equal(result.allowed, false);
  assert.equal(invoked, false);
});

test("rejects accessor-backed evidence without invoking getters", async () => {
  let invoked = false;
  const hostileEvidence = {};
  Object.defineProperties(hostileEvidence, {
    authorization: { enumerable: true, value: "allowed" },
    workId: { enumerable: true, value: context.workId },
    editionId: { enumerable: true, value: context.editionId },
    progressRevision: { enumerable: true, value: context.progressRevision },
    unitId: { enumerable: true, value: "chapter-4" },
    digest: { enumerable: true, get() { invoked = true; return "sha256:abc"; } }
  });
  const result = await validateClaimSupport({ claims, evidenceById: { e1: hostileEvidence }, context, verifier: supported });
  assert.equal(result.allowed, false);
  assert.equal(invoked, false);
});
