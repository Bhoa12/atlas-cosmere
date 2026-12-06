import test from "node:test";
import assert from "node:assert/strict";
import { authorizeCrossWorkEvidence } from "../../src/hoid/safety/authorizeCrossWorkEvidence.mjs";

const progress = { status: "resolved", workId: "work-a", editionId: "ed-a", revision: "rev-a", ordinal: 4 };
const evidence = { workId: "work-b", unitOrdinal: 2 };
const policy = {
  status: "verified", policyId: "policy-1", revision: "p1",
  grants: [{ grantId: "grant-1", readerWorkId: "work-a", readerEditionId: "ed-a",
    readerManifestRevision: "rev-a", evidenceWorkId: "work-b", maxEvidenceOrdinal: 2 }]
};
const verify = value => value === policy;

test("same-work evidence delegates to the ordinary progress gate", () => {
  assert.deepEqual(authorizeCrossWorkEvidence({ progress, evidence: { workId: "work-a" } }),
    { ok: true, scope: "same-work", requiresProgressGate: true });
});

test("cross-work evidence requires a verified explicit grant", () => {
  assert.equal(authorizeCrossWorkEvidence({ progress, evidence, policy, verifyPolicy: verify }).ok, true);
  assert.equal(authorizeCrossWorkEvidence({ progress, evidence, policy, verifyPolicy: () => false }).reason,
    "spoiler-policy-unverified");
});

test("missing grant and mismatched reader edition deny", () => {
  assert.equal(authorizeCrossWorkEvidence({ progress, evidence, policy: { ...policy, grants: [] },
    verifyPolicy: () => true }).reason, "cross-work-grant-missing");
  const otherEdition = { ...progress, editionId: "ed-other" };
  assert.equal(authorizeCrossWorkEvidence({ progress: otherEdition, evidence, policy,
    verifyPolicy: () => true }).reason, "cross-work-grant-missing");
});

test("evidence beyond the explicit grant is denied", () => {
  assert.equal(authorizeCrossWorkEvidence({ progress, evidence: { ...evidence, unitOrdinal: 3 },
    policy, verifyPolicy: verify }).reason, "cross-work-evidence-beyond-grant");
});

test("malformed ordinals and unresolved progress fail closed", () => {
  assert.equal(authorizeCrossWorkEvidence({ progress, evidence: { ...evidence, unitOrdinal: NaN },
    policy, verifyPolicy: verify }).reason, "cross-work-evidence-beyond-grant");
  assert.equal(authorizeCrossWorkEvidence({ progress: { ...progress, status: "unknown" },
    evidence, policy, verifyPolicy: verify }).reason, "missing-or-unresolved-context");
});
