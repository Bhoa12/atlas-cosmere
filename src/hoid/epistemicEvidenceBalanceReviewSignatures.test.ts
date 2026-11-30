import { describe, expect, it } from "vitest";
import {
  createHoidExactApprovedClaimAttestation,
  type HoidExactApprovedClaim,
  type HoidExactEvidenceRecord,
} from "./exactUnitClaimIntegrity";
import { createHoidChapterReference } from "./chapterReference";
import type { HoidExactUnitEvidencePolicy } from "./unitEvidenceAuthorizationV2";
import {
  reviewHoidEpistemicEvidenceBalance,
  type HoidEvidenceBalanceReviewerSubmission,
  type HoidEvidenceBalanceReviewResult,
} from "./epistemicEvidenceBalanceReview";
import {
  buildHoidEvidenceBalanceReviewSigningMessage,
  isHoidAuthenticatedEvidenceBalanceReview,
  verifyHoidEvidenceBalanceReviewSignatures,
  type HoidEvidenceBalanceReviewSignatureContext,
  type HoidEvidenceBalanceReviewSignatureEnvelope,
} from "./epistemicEvidenceBalanceReviewSignatures";
import {
  buildHoidReviewerTrustRegistrySigningMessage,
  type HoidEd25519VerificationPort,
  type HoidReviewerTrustKey,
  type HoidReviewerTrustRegistryUnsigned,
} from "./editorialReviewSignatures";
import { sha256Hex } from "./sha256";

const now = "2026-11-29T20:00:00.000Z";
const rootKey = Object.freeze({
  keyId: "hoid-root-2026",
  publicKeyHex: "11".repeat(32),
});
const reviewerKeys: readonly HoidReviewerTrustKey[] = Object.freeze([
  Object.freeze({
    keyId: "reviewer-key-a",
    reviewerId: "reviewer-a",
    independenceDomain: "epistemic-primary",
    algorithm: "Ed25519" as const,
    publicKeyHex: "22".repeat(32),
    status: "active" as const,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-01-01T00:00:00.000Z",
    revokedAt: null,
    allowedRepositoryFullNames: Object.freeze(["Bhoa12/atlas-cosmere"]),
  }),
  Object.freeze({
    keyId: "reviewer-key-b",
    reviewerId: "reviewer-b",
    independenceDomain: "epistemic-independent",
    algorithm: "Ed25519" as const,
    publicKeyHex: "33".repeat(32),
    status: "active" as const,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-01-01T00:00:00.000Z",
    revokedAt: null,
    allowedRepositoryFullNames: Object.freeze(["Bhoa12/atlas-cosmere"]),
  }),
]);

const context: HoidEvidenceBalanceReviewSignatureContext = Object.freeze({
  schemaVersion: 1,
  repositoryFullName: "Bhoa12/atlas-cosmere",
  pullRequestNumber: 314,
  baseRef: "feat/hoid-ia-core-run420",
  baseSha: "a".repeat(40),
  headRef: "feat/hoid-ia-core-run421",
  headSha: "b".repeat(40),
});

const evidence: readonly HoidExactEvidenceRecord[] = Object.freeze([
  Object.freeze({
    id: "evidence.alpha",
    aliases: Object.freeze(["Entidad Alfa"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia alfa.",
  }),
  Object.freeze({
    id: "evidence.beta",
    aliases: Object.freeze(["Entidad Beta"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia beta.",
  }),
]);

function reference(bookId: string, chapterNumber: number) {
  const result = createHoidChapterReference(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic chapter reference unavailable");
  return result.reference;
}

const policies: readonly HoidExactUnitEvidencePolicy[] = Object.freeze(
  evidence.map(item => Object.freeze({
    schemaVersion: 2 as const,
    evidenceId: item.id,
    source: reference("twok", 2),
    firstSafeAppearance: reference("twok", 2),
    unlock: reference("twok", 3),
  })),
);

const core = Object.freeze({
  id: "claim.balance.signature",
  text: "Afirmación editorial sintética para probar recibos autenticados.",
  intent: "explain" as const,
  evidenceIds: Object.freeze(["evidence.alpha", "evidence.beta"]),
  assertionKind: "theory" as const,
});

const attestation = createHoidExactApprovedClaimAttestation(
  core,
  evidence,
  policies,
  Object.freeze({
    reviewerId: "original-approver",
    reviewedAt: "2026-11-24T18:10:00.000Z",
  }),
);
if (attestation.status !== "valid") throw new Error("Synthetic exact-unit attestation failed");

const claim: HoidExactApprovedClaim = Object.freeze({
  ...core,
  integrity: attestation.integrity,
  review: attestation.review,
});

function reviewer(
  reviewerId: string,
  roles: readonly ("supports" | "challenges" | "context")[],
  counterevidenceSearch: "completed" | "not-completed" = "completed",
): HoidEvidenceBalanceReviewerSubmission {
  return Object.freeze({
    schemaVersion: 1,
    reviewerId,
    reviewedAt: "2026-11-25T18:10:00.000Z",
    claimSha256: claim.integrity.claimSha256,
    evidenceSha256: claim.integrity.evidenceSha256,
    counterevidenceSearch,
    entries: Object.freeze(evidence.map((item, index) => Object.freeze({
      evidenceId: item.id,
      role: roles[index],
      rationale: "Justificación editorial original y sintética para la revisión.",
    }))),
  });
}

function createBalance(
  first = reviewer("reviewer-a", ["supports", "challenges"]),
  second = reviewer("reviewer-b", ["supports", "challenges"]),
): HoidEvidenceBalanceReviewResult {
  return reviewHoidEpistemicEvidenceBalance({
    claim,
    evidence,
    policies,
    reviews: Object.freeze([first, second]),
  });
}

function fakeSignature(message: string, publicKeyHex: string): string {
  return sha256Hex(message + "|" + publicKeyHex).repeat(2);
}

const fakeVerifier: HoidEd25519VerificationPort = Object.freeze({
  async verify(input: { publicKeyHex: string; message: string; signatureHex: string; signal?: AbortSignal }): Promise<boolean> {
    return input.signatureHex === fakeSignature(input.message, input.publicKeyHex);
  },
});

function createRegistry(overrides: readonly Partial<HoidReviewerTrustKey>[] = []) {
  const keys = reviewerKeys.map((key, index) => Object.freeze({
    ...key,
    ...(overrides[index] ?? {}),
  })).sort((left, right) => left.keyId.localeCompare(right.keyId));
  const unsigned: HoidReviewerTrustRegistryUnsigned = Object.freeze({
    schemaVersion: 2,
    revision: 7,
    issuedAt: "2026-11-20T00:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
    keys: Object.freeze(keys),
  });
  const message = buildHoidReviewerTrustRegistrySigningMessage(unsigned);
  if (!message) throw new Error("Synthetic trust registry payload invalid");
  return Object.freeze({
    ...unsigned,
    rootSignature: Object.freeze({
      algorithm: "Ed25519" as const,
      keyId: rootKey.keyId,
      signatureHex: fakeSignature(message, rootKey.publicKeyHex),
    }),
  });
}

function signaturesFor(
  balance: HoidEvidenceBalanceReviewResult,
  contextInput: HoidEvidenceBalanceReviewSignatureContext = context,
): readonly HoidEvidenceBalanceReviewSignatureEnvelope[] {
  return Object.freeze(reviewerKeys.map(key => {
    const message = buildHoidEvidenceBalanceReviewSigningMessage(
      balance,
      contextInput,
      key.reviewerId,
      key.keyId,
    );
    if (!message) throw new Error("Synthetic evidence-balance signing message unavailable");
    return Object.freeze({
      schemaVersion: 1 as const,
      algorithm: "Ed25519" as const,
      reviewerId: key.reviewerId,
      keyId: key.keyId,
      signatureHex: fakeSignature(message, key.publicKeyHex),
    });
  }));
}

async function verify(
  balance: HoidEvidenceBalanceReviewResult,
  signatureInput: unknown = signaturesFor(balance),
  registryInput: unknown = createRegistry(),
  contextInput: unknown = context,
  verifierInput: unknown = fakeVerifier,
  signal?: AbortSignal,
) {
  return verifyHoidEvidenceBalanceReviewSignatures(
    balance,
    contextInput,
    signatureInput,
    registryInput as Parameters<typeof verifyHoidEvidenceBalanceReviewSignatures>[3],
    rootKey,
    verifierInput as HoidEd25519VerificationPort,
    now,
    7,
    signal,
  );
}

describe("Hoid authenticated epistemic evidence-balance receipts", () => {
  it("authenticates both independent reviewers against the root-signed registry", async () => {
    const balance = createBalance();
    expect(balance.status).toBe("consensus");
    const result = await verify(balance);
    expect(result).toMatchObject({
      status: "verified",
      registryRevision: 7,
      verifiedReviewerCount: 2,
      independentReviewerCount: 2,
      assessmentDigest: balance.status === "consensus" ? balance.assessmentDigest : "",
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
    expect(isHoidAuthenticatedEvidenceBalanceReview(result)).toBe(true);
    expect(JSON.stringify(result)).not.toContain("reviewer-a");
    expect(JSON.stringify(result)).not.toContain("evidence.alpha");
    expect(JSON.stringify(result)).not.toContain("Justificación editorial");
  });

  it("rejects two authenticated reviewers assigned to the same independence domain", async () => {
    const balance = createBalance();
    const sharedDomainRegistry = createRegistry([
      { independenceDomain: "epistemic-shared" },
      { independenceDomain: "epistemic-shared" },
    ]);
    expect(await verify(balance, signaturesFor(balance), sharedDomainRegistry)).toMatchObject({
      status: "invalid",
      reason: "independent-reviewer-quorum-not-reached",
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  });

  it("authenticates a disputed assessment without resolving or hiding the dispute", async () => {
    const balance = createBalance(
      reviewer("reviewer-a", ["supports", "challenges"]),
      reviewer("reviewer-b", ["supports", "supports"]),
    );
    expect(balance.status).toBe("disputed");
    const result = await verify(balance);
    expect(result.status).toBe("verified");
  });

  it("binds signatures to the exact PR head, base and assessment digest", async () => {
    const balance = createBalance();
    const signatures = signaturesFor(balance);
    const changedHead = Object.freeze({ ...context, headSha: "c".repeat(40) });
    const result = await verify(balance, signatures, createRegistry(), changedHead);
    expect(result).toMatchObject({ status: "invalid", reason: "signature-invalid" });
  });

  it("rejects a signature set with a changed assessment", async () => {
    const original = createBalance();
    const altered = createBalance(
      reviewer("reviewer-a", ["supports", "context"]),
      reviewer("reviewer-b", ["supports", "context"]),
    );
    const result = await verify(altered, signaturesFor(original));
    expect(result).toMatchObject({ status: "invalid", reason: "signature-invalid" });
  });

  it("rejects duplicate or incomplete reviewer sets", async () => {
    const balance = createBalance();
    const signatures = signaturesFor(balance);
    const duplicate = Object.freeze([signatures[0], signatures[0]]);
    expect(await verify(balance, duplicate)).toMatchObject({
      status: "invalid",
      reason: "reviewer-set-mismatch",
    });
    expect(await verify(balance, [signatures[0]])).toMatchObject({
      status: "invalid",
      reason: "invalid-signatures",
    });
  });

  it("rejects a reviewer key revoked by the current trust registry", async () => {
    const balance = createBalance();
    const revokedRegistry = createRegistry([
      { status: "revoked", revokedAt: "2026-11-28T00:00:00.000Z" },
      {},
    ]);
    expect(await verify(balance, signaturesFor(balance), revokedRegistry)).toMatchObject({
      status: "invalid",
      reason: "key-revoked",
    });
  });

  it("rejects a key whose registered reviewer identity differs from the signed reviewer", async () => {
    const balance = createBalance();
    const mismatchedRegistry = createRegistry([
      { reviewerId: "different-reviewer" },
      {},
    ]);
    expect(await verify(balance, signaturesFor(balance), mismatchedRegistry)).toMatchObject({
      status: "invalid",
      reason: "reviewer-key-mismatch",
    });
  });

  it("rejects copied or JSON-restored review results", async () => {
    const balance = createBalance();
    const clone = Object.freeze(JSON.parse(JSON.stringify(balance))) as HoidEvidenceBalanceReviewResult;
    expect(buildHoidEvidenceBalanceReviewSigningMessage(
      clone,
      context,
      "reviewer-a",
      "reviewer-key-a",
    )).toBeNull();
    expect(await verify(clone, [])).toMatchObject({
      status: "invalid",
      reason: "review-not-signable",
    });
  });

  it("does not allow incomplete counterevidence reviews to be signed", async () => {
    const incomplete = createBalance(
      reviewer("reviewer-a", ["supports", "challenges"], "not-completed"),
      reviewer("reviewer-b", ["supports", "challenges"]),
    );
    expect(incomplete.status).toBe("incomplete");
    expect(await verify(incomplete, [])).toMatchObject({
      status: "invalid",
      reason: "review-not-signable",
    });
  });

  it("rejects malformed contexts and accessor-backed signature envelopes without invoking getters", async () => {
    const balance = createBalance();
    expect(await verify(balance, signaturesFor(balance), createRegistry(), {
      ...context,
      headSha: "not-a-commit",
    })).toMatchObject({ status: "invalid", reason: "invalid-context" });

    let invoked = false;
    const accessor = Object.defineProperty({}, "schemaVersion", {
      enumerable: true,
      get() {
        invoked = true;
        return 1;
      },
    });
    const validSignatures = signaturesFor(balance);
    expect(await verify(balance, [accessor, validSignatures[1]])).toMatchObject({
      status: "invalid",
      reason: "invalid-signatures",
    });
    expect(invoked).toBe(false);
  });

  it("fails closed when the verifier is unavailable and supports cancellation", async () => {
    const balance = createBalance();
    expect(await verify(balance, signaturesFor(balance), createRegistry(), context, {})).toMatchObject({
      status: "invalid",
      reason: "verifier-unavailable",
    });
    const controller = new AbortController();
    controller.abort();
    expect(await verify(balance, signaturesFor(balance), createRegistry(), context, fakeVerifier, controller.signal))
      .toMatchObject({ status: "aborted", reason: "verification-aborted" });
  });

  it("rejects serialized authenticated capabilities", async () => {
    const result = await verify(createBalance());
    expect(result.status).toBe("verified");
    const clone = Object.freeze(JSON.parse(JSON.stringify(result)));
    expect(isHoidAuthenticatedEvidenceBalanceReview(clone)).toBe(false);
  });
});
