import { describe, expect, it } from "vitest";
import { sha256Hex } from "./sha256";
import {
  validateHoidNarrativeGraphPackageCoverage,
  validateHoidNarrativeGraphPromotionEnvelope,
  isHoidTrustedNarrativeKnowledgeGraphPreview,
} from "./trustedNarrativeKnowledgeGraphPreview";

const SHA_A = "a".repeat(64);
const SHA_B = "b".repeat(64);
const SHA_C = "c".repeat(64);
const SHA_D = "d".repeat(64);
const CLAIM_TEXT = "Synthetic reviewed claim text.";

function plan() {
  const base = Object.freeze({
    schemaVersion: 1 as const,
    status: "ready-for-protected-review" as const,
    reviewBundleFingerprint: SHA_A,
    knowledgeBundleFingerprint: SHA_B,
    receiptsFingerprint: SHA_C,
    receiptReviewerIds: Object.freeze(["reviewer-a", "reviewer-b"]),
    packetCount: 2,
    packets: Object.freeze([
      Object.freeze({
        category: "summary" as const,
        draftId: "summary.one",
        packetId: "review:" + SHA_B,
        contentSha256: SHA_C,
      }),
      Object.freeze({
        category: "atomic-claim" as const,
        draftId: "claim.one",
        packetId: SHA_D,
        contentSha256: SHA_A,
      }),
    ]),
    progressRevision: 7,
    progressFingerprint: SHA_D,
    requiresProtectedReview: true as const,
    promotionAllowed: false as const,
    productionWritePerformed: false as const,
  });
  const fingerprint = sha256Hex(JSON.stringify([
    "hoid-editorial-bundle-promotion-plan-v1",
    base.reviewBundleFingerprint,
    base.knowledgeBundleFingerprint,
    base.receiptsFingerprint,
    base.receiptReviewerIds,
    base.packetCount,
    base.packets,
    base.progressRevision,
    base.progressFingerprint,
  ]));
  return Object.freeze({ ...base, fingerprint });
}

function sourceClaims() {
  return Object.freeze([
    Object.freeze({
      id: "claim.one",
      statement: CLAIM_TEXT,
      intent: "explain",
      assertionKind: "relationship",
      evidence: Object.freeze([Object.freeze({})]),
    }),
  ]);
}

function signedPackage(id = "claim.one", text = CLAIM_TEXT) {
  return Object.freeze({
    claim: Object.freeze({
      id,
      text,
      intent: "explain",
      assertionKind: "relationship",
      evidenceIds: Object.freeze(["evidence.one"]),
    }),
    evidence: Object.freeze([Object.freeze({})]),
    policies: Object.freeze([Object.freeze({})]),
  });
}

function request() {
  return Object.freeze({
    schemaVersion: 2,
    repositoryFullName: "Bhoa12/atlas-cosmere",
    pullRequestNumber: 447,
    expectedBaseRef: "feat/hoid-ia-core-run446",
    expectedBaseSha: "1".repeat(40),
    expectedHeadRef: "feat/hoid-ia-core-run447",
    expectedHeadSha: "2".repeat(40),
    promotionManifestPath: "editorial/promotion-manifest.json",
    minimumApprovals: 2,
    requireCodeOwnerReview: true,
    requireDismissStaleReviews: true,
    requireEnforcedAdmins: true,
  });
}

function readyPromotionResult() {
  const currentPlan = plan();
  const approved = Object.freeze({
    status: "ready-for-maintainer-commit",
    repositoryFullName: "Bhoa12/atlas-cosmere",
    pullRequestNumber: 447,
    baseSha: "1".repeat(40),
    headSha: "2".repeat(40),
    promotionPlanFingerprint: currentPlan.fingerprint,
    reviewBundleFingerprint: SHA_A,
    receiptsFingerprint: SHA_C,
    authenticatedReceiptReviewerIds: Object.freeze(["reviewer-b", "reviewer-a"]),
    approvalReviewerIds: Object.freeze(["reviewer-a", "reviewer-b"]),
    requiredApprovals: 2,
    protectedReviewVerified: true,
    editorialReviewComplete: true,
    verifiedReceiptCount: 2,
    trustRegistryRevision: 5,
    independentReviewerCount: 2,
    signatureBatchFingerprint: SHA_B,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
  const revisionBound = Object.freeze({
    status: "ready-for-maintainer-commit",
    authorization: approved,
    trustDomainId: "atlas-cosmere-production",
    trustRegistryRevision: 5,
    minimumRegistryRevision: 4,
    minimumRevisionPersisted: true,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
  const quorum = Object.freeze({
    status: "verified",
    reviewBundleFingerprint: SHA_A,
    promotionPlanFingerprint: currentPlan.fingerprint,
    progressRevision: 7,
    verifiedReviewerCount: 2,
    independentReviewerCount: 2,
    reviewerIds: Object.freeze(["reviewer-a", "reviewer-b"]),
    promotionAllowed: false,
    productionWritePerformed: false,
  });
  return Object.freeze({
    status: "ready-for-maintainer-commit",
    authorization: revisionBound,
    bundleReviewQuorum: quorum,
    bootstrapFingerprint: SHA_B,
    configuredMinimumRegistryRevision: 3,
    persistedMinimumRegistryRevision: 4,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}

describe("Hoid trusted narrative graph preview gate", () => {
  it("rejects a structurally forged review preview", () => {
    expect(isHoidTrustedNarrativeKnowledgeGraphPreview(Object.freeze({
      status: "review-authorized-preview",
      projection: Object.freeze({}),
      envelope: Object.freeze({}),
      productionActivation: "not-activated",
      promotionAllowed: false,
      productionWritePerformed: false,
    }))).toBe(false);
  });


  it("binds an exact-unit claim to the reviewed draft identity and text", () => {
    expect(validateHoidNarrativeGraphPackageCoverage(
      Object.freeze([signedPackage()]),
      plan().packets,
      sourceClaims(),
    )).toBe(true);
  });

  it("rejects a claim absent from the reviewed bundle", () => {
    expect(validateHoidNarrativeGraphPackageCoverage(
      Object.freeze([signedPackage("claim.unreviewed")]),
      plan().packets,
      sourceClaims(),
    )).toBe(false);
  });

  it("rejects changed claim text, duplicate packages and malformed packet manifests", () => {
    expect(validateHoidNarrativeGraphPackageCoverage(
      Object.freeze([signedPackage("claim.one", "Altered claim text.")]),
      plan().packets,
      sourceClaims(),
    )).toBe(false);

    expect(validateHoidNarrativeGraphPackageCoverage(
      Object.freeze([signedPackage(), signedPackage()]),
      plan().packets,
      sourceClaims(),
    )).toBe(false);

    expect(validateHoidNarrativeGraphPackageCoverage(
      Object.freeze([signedPackage()]),
      Object.freeze([{ category: "atomic-claim", draftId: "claim.one", packetId: "bad", contentSha256: "bad" }]),
      sourceClaims(),
    )).toBe(false);
  });

  it("accepts a trusted-host result only when quorum, packet receipts, protected review and revision floor agree", () => {
    const currentPlan = plan();
    expect(validateHoidNarrativeGraphPromotionEnvelope(
      readyPromotionResult(),
      currentPlan,
      request(),
    )).toMatchObject({
      status: "valid",
      envelope: {
        repositoryFullName: "Bhoa12/atlas-cosmere",
        pullRequestNumber: 447,
        promotionPlanFingerprint: currentPlan.fingerprint,
        reviewBundleFingerprint: SHA_A,
        independentReviewerCount: 2,
        trustRegistryRevision: 5,
        minimumRegistryRevision: 4,
        verifiedReceiptCount: 2,
      },
    });
  });

  it("rejects a single-reviewer quorum even when packet receipts and GitHub review are present", () => {
    const value = readyPromotionResult();
    const altered = Object.freeze({
      ...value,
      bundleReviewQuorum: Object.freeze({
        ...value.bundleReviewQuorum,
        independentReviewerCount: 1,
      }),
    });
    expect(validateHoidNarrativeGraphPromotionEnvelope(altered, plan(), request())).toMatchObject({
      status: "invalid",
      reason: "promotion-envelope-mismatch",
    });
  });

  it("rejects a mismatched PR head or a production-write claim", () => {
    const value = readyPromotionResult();
    const alteredHead = Object.freeze({
      ...value,
      authorization: Object.freeze({
        ...value.authorization,
        authorization: Object.freeze({
          ...value.authorization.authorization,
          headSha: "3".repeat(40),
        }),
      }),
    });
    expect(validateHoidNarrativeGraphPromotionEnvelope(alteredHead, plan(), request()).status).toBe("invalid");

    const claimedWrite = Object.freeze({ ...value, productionWritePerformed: true });
    expect(validateHoidNarrativeGraphPromotionEnvelope(claimedWrite, plan(), request()).status).toBe("invalid");
  });
});
