import { describe, expect, it } from "vitest";
import { HOID_EDITORIAL_DRAFTS } from "./editorialDrafts";
import { HOID_EDITORIAL_CLAIM_DRAFTS } from "./editorialClaimDrafts";
import { HOID_EDITORIAL_ENTITY_DRAFTS } from "./editorialEntityDrafts";
import { HOID_EDITORIAL_RELATIONSHIP_DRAFTS } from "./editorialRelationshipDrafts";
import { buildHoidEditorialKnowledgeBundle } from "./editorialKnowledgeBundle";
import { buildHoidEditorialReviewBundle } from "./editorialReviewBundle";
import { createHoidReadingCursor } from "./readingManifest";
import {
  buildHoidReviewerTrustRegistrySigningMessage,
  type HoidReviewerTrustKey,
  type HoidReviewerTrustRegistryUnsigned,
} from "./editorialReviewSignatures";
import { buildHoidEditorialReviewKit } from "./editorialReviewKit";
import { createHoidEditorialClaimDependencyManifest } from "./editorialClaimDependencyGraph";
import {
  buildHoidEditorialClaimDependencyReviewPackets,
  type HoidEditorialClaimDependencyReviewPacket,
} from "./editorialClaimDependencyReview";
import {
  buildHoidEditorialClaimDependencyReviewSigningMessage,
  verifyHoidEditorialClaimDependencyReviewAuthorization,
} from "./editorialClaimDependencyAuthorization";
import { sha256Hex } from "./sha256";

const REVIEWED_AT = "2026-11-25T18:00:00.000Z";
const DEPENDENCY_REVIEWED_AT = "2026-11-28T04:00:00.000Z";
const NOW = "2026-11-29T05:00:00.000Z";
const REPOSITORY = "Bhoa12/atlas-cosmere";
const rootKey = Object.freeze({
  keyId: "root-2026",
  publicKeyHex: "11".repeat(32),
});
const reviewerKey: HoidReviewerTrustKey = Object.freeze({
  keyId: "dependency-reviewer-key",
  reviewerId: "dependency-reviewer",
  algorithm: "Ed25519",
  publicKeyHex: "22".repeat(32),
  status: "active",
  validFrom: "2026-01-01T00:00:00.000Z",
  validUntil: "2027-01-01T00:00:00.000Z",
  revokedAt: null,
  allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
});

const sourceInput = Object.freeze({
  summaries: HOID_EDITORIAL_DRAFTS,
  claims: HOID_EDITORIAL_CLAIM_DRAFTS,
  entities: HOID_EDITORIAL_ENTITY_DRAFTS.filter(item => item.identity.status === "resolved"),
  relationships: HOID_EDITORIAL_RELATIONSHIP_DRAFTS.filter(item =>
    item.subject.id !== "edgedancer.unnamed-girl" &&
    item.object.id !== "edgedancer.unnamed-girl",
  ),
});
const knowledgeResult = buildHoidEditorialKnowledgeBundle(sourceInput);
if (knowledgeResult.status !== "ready-for-review") throw new Error("Knowledge fixture unavailable");
const knowledgeManifest = knowledgeResult.manifest;
const reviewResult = buildHoidEditorialReviewBundle(knowledgeManifest, sourceInput);
if (reviewResult.status !== "ready-for-review") throw new Error("Review fixture unavailable");
const reviewManifest = reviewResult.manifest;
const reviewManifestFingerprint = reviewManifest.fingerprint;
const basePackets = reviewResult.packets;

function progressSnapshot(revision = 17) {
  const cursor = createHoidReadingCursor("twok", 5);
  if (cursor.status !== "ready") throw new Error("Progress fixture unavailable");
  return Object.freeze({
    schemaVersion: 2,
    revision,
    positions: Object.freeze([
      Object.freeze({ bookId: "twok", cursor: cursor.cursor }),
    ]),
    updatedAt: REVIEWED_AT,
  });
}

function approvedBaseReceipts() {
  return Object.freeze({
    schemaVersion: 1,
    reviewBundleFingerprint: reviewManifestFingerprint,
    summaries: Object.freeze(basePackets.summaries.map(packet => ({
      schemaVersion: 1,
      packetId: packet.packetId,
      draftId: packet.draftId,
      summarySha256: packet.summarySha256,
      sourceDocumentSha256: packet.sourceDocumentSha256,
      decision: "approved",
      reviewerId: "summary-reviewer",
      reviewedAt: REVIEWED_AT,
      checklist: {
        factualAccuracy: true,
        completeness: true,
        originality: true,
        spoilerCeiling: true,
        provenance: true,
      },
      noteCodes: ["no-issues"],
    }))),
    claims: Object.freeze(basePackets.claims.map(packet => ({
      schemaVersion: 1,
      packetId: packet.packetId,
      draftId: packet.draftId,
      claimSha256: packet.claimSha256,
      decision: "approved",
      reviewerId: "claim-reviewer",
      reviewedAt: REVIEWED_AT,
      checklist: {
        factualAccuracy: true,
        atomicity: true,
        subjectIdentity: true,
        completeness: true,
        originality: true,
        spoilerCeiling: true,
        provenance: true,
      },
      noteCodes: ["no-issues"],
    }))),
    entities: Object.freeze(basePackets.entities.map(packet => ({
      schemaVersion: 1,
      packetId: packet.packetId,
      draftId: packet.draftId,
      identitySha256: packet.identitySha256,
      draftSha256: packet.draftSha256,
      decision: "approved",
      reviewerId: "entity-reviewer",
      reviewedAt: REVIEWED_AT,
      checklist: {
        factualAccuracy: true,
        identityResolution: true,
        uniqueness: true,
        completeness: true,
        spoilerCeiling: true,
        provenance: true,
      },
      noteCodes: ["no-issues"],
    }))),
    relationships: Object.freeze(basePackets.relationships.map(packet => ({
      schemaVersion: 1,
      packetId: packet.packetId,
      draftId: packet.draftId,
      claimSha256: packet.claimSha256,
      decision: "approved",
      reviewerId: "relationship-reviewer",
      reviewedAt: REVIEWED_AT,
      checklist: {
        factualAccuracy: true,
        relationshipAccuracy: true,
        entityIdentity: true,
        completeness: true,
        originality: true,
        spoilerCeiling: true,
        provenance: true,
      },
      noteCodes: ["no-issues"],
    }))),
  });
}

function buildReviewKit(headSha = "d".repeat(40)) {
  const result = buildHoidEditorialReviewKit({
    knowledgeManifest,
    sourceInput,
    receipts: approvedBaseReceipts(),
    progressSnapshot: progressSnapshot(),
    context: {
      repositoryFullName: REPOSITORY,
      pullRequestNumber: 295,
      baseRef: "feat/hoid-ia-core-run401",
      baseSha: "0443026c3e19c6f0b46c71d45b0150e8e12ab80a",
      headRef: "feat/hoid-ia-core-run402",
      headSha,
      promotionManifestPath: "docs/hoid/EDITORIAL_PROMOTION_MANIFEST.json",
    },
  });
  if (result.status !== "ready") throw new Error("Review kit fixture unavailable: " + result.status);
  return result.kit;
}

const claims = HOID_EDITORIAL_CLAIM_DRAFTS;
if (claims.length === 0) throw new Error("At least one atomic claim is required for the fixture");
const graphResult = createHoidEditorialClaimDependencyManifest(
  claims,
  claims.map(claim => ({ claimId: claim.id, dependsOnClaimIds: [] })),
);
if (graphResult.status !== "ready-for-review") throw new Error("Dependency graph fixture unavailable");
const dependencyManifest = graphResult.manifest;
const dependencyReviewResult = buildHoidEditorialClaimDependencyReviewPackets(
  claims,
  dependencyManifest,
);
if (dependencyReviewResult.status !== "ready-for-review") {
  throw new Error("Dependency review fixture unavailable");
}
const dependencyReviewManifest = dependencyReviewResult.manifest;
const dependencyPackets = dependencyReviewResult.packets;

function approvedDependencyReceipt(
  packet: HoidEditorialClaimDependencyReviewPacket,
  overrides: Record<string, unknown> = {},
) {
  return {
    schemaVersion: 1,
    packetId: packet.packetId,
    graphFingerprint: packet.graphFingerprint,
    claimId: packet.claimId,
    claimSha256: packet.claimSha256,
    decision: "approved",
    reviewerId: "dependency-reviewer",
    reviewedAt: DEPENDENCY_REVIEWED_AT,
    checklist: {
      dependencyCompleteness: true,
      spoilerCeiling: true,
    },
    noteCodes: ["no-issues"],
    ...overrides,
  };
}

function dependencyReceiptBatch(
  packets: readonly HoidEditorialClaimDependencyReviewPacket[] = dependencyPackets,
  overrides: Readonly<Record<string, Record<string, unknown>>> = {},
) {
  return {
    schemaVersion: 1,
    manifestFingerprint: dependencyReviewManifest.fingerprint,
    receipts: packets.map(packet => approvedDependencyReceipt(packet, overrides[packet.packetId] ?? {})),
  };
}

function fakeSignature(message: string, publicKeyHex: string): string {
  return sha256Hex(message + "|" + publicKeyHex).repeat(2);
}

function createFakeVerifier() {
  return Object.freeze({
    async verify(input: { publicKeyHex: string; message: string; signatureHex: string }) {
      return input.signatureHex === fakeSignature(input.message, input.publicKeyHex);
    },
  });
}

function createRegistry(overrides: Partial<HoidReviewerTrustKey> = {}) {
  const key = Object.freeze({ ...reviewerKey, ...overrides });
  const unsigned: HoidReviewerTrustRegistryUnsigned = Object.freeze({
    schemaVersion: 1,
    revision: 7,
    issuedAt: "2026-11-01T00:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
    keys: Object.freeze([key]),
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

function createSignatures(
  kit: ReturnType<typeof buildReviewKit>,
  receipts = dependencyReceiptBatch(),
) {
  return dependencyPackets.map(packet => {
    const receipt = receipts.receipts.find(item => item.packetId === packet.packetId);
    if (!receipt) throw new Error("Synthetic dependency receipt missing");
    const payload = buildHoidEditorialClaimDependencyReviewSigningMessage(
      kit,
      dependencyManifest,
      dependencyReviewManifest,
      packet.packetId,
      receipt,
      reviewerKey.keyId,
    );
    if (payload.status !== "ready") throw new Error("Synthetic dependency signing payload invalid");
    return Object.freeze({
      schemaVersion: 1 as const,
      algorithm: "Ed25519" as const,
      packetId: packet.packetId,
      keyId: reviewerKey.keyId,
      signatureHex: fakeSignature(payload.message, reviewerKey.publicKeyHex),
    });
  });
}

function verificationInput(
  kit = buildReviewKit(),
  receipts = dependencyReceiptBatch(),
  signatures: readonly unknown[] = createSignatures(kit, receipts),
  registry = createRegistry(),
) {
  return {
    reviewKit: kit,
    dependencyManifest,
    dependencyReviewManifest,
    receiptBatch: receipts,
    signatures,
    registry,
    rootKey,
    verifier: createFakeVerifier(),
    now: NOW,
    minimumRegistryRevision: 7,
  };
}

describe("Hoid signed dependency-review authorization", () => {
  it("builds a domain-separated message bound to the exact kit, PR head, graph, packet and receipt", () => {
    const kit = buildReviewKit();
    const packet = dependencyPackets[0];
    const receipt = dependencyReceiptBatch().receipts[0];
    const payload = buildHoidEditorialClaimDependencyReviewSigningMessage(
      kit,
      dependencyManifest,
      dependencyReviewManifest,
      packet.packetId,
      receipt,
      reviewerKey.keyId,
    );
    expect(payload.status).toBe("ready");
    if (payload.status !== "ready") return;
    expect(payload.message).toContain(kit.fingerprint);
    expect(payload.message).toContain(kit.context.headSha);
    expect(payload.message).toContain(dependencyManifest.entries[0].claimSha256);
    expect(payload.message).not.toContain(claims[0].statement);
    expect(payload.message).not.toContain("OEBPS");
    expect(payload.messageSha256).toBe(sha256Hex(payload.message));
  });

  it("verifies the complete dependency receipt set against the root-authenticated reviewer registry", async () => {
    const kit = buildReviewKit();
    const result = await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit),
    );
    expect(result).toMatchObject({
      status: "verified",
      reviewKitFingerprint: kit.fingerprint,
      dependencyGraphFingerprint: dependencyReviewManifest.graphFingerprint,
      dependencyReviewManifestFingerprint: dependencyReviewManifest.fingerprint,
      registryRevision: 7,
      verifiedPacketCount: dependencyPackets.length,
      dependencyReviewAuthorized: true,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    if (result.status === "verified") {
      expect(result.reviewerIds).toEqual(["dependency-reviewer"]);
      expect(result.messageFingerprints).toHaveLength(dependencyPackets.length);
    }
  });

  it("rejects replay of a dependency signature against a different Pull Request HEAD", async () => {
    const originalKit = buildReviewKit();
    const signatures = createSignatures(originalKit);
    const changedHeadKit = buildReviewKit("e".repeat(40));
    const result = await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(changedHeadKit, dependencyReceiptBatch(), signatures),
    );
    expect(result).toMatchObject({
      status: "invalid",
      reason: "trust-verification-failed",
      trustReason: "signature-invalid",
      promotionAllowed: false,
    });
  });

  it("rejects a receipt whose reviewer identity changed after signing", async () => {
    const kit = buildReviewKit();
    const originalReceipts = dependencyReceiptBatch();
    const signatures = createSignatures(kit, originalReceipts);
    const changedReceipts = dependencyReceiptBatch(dependencyPackets, {
      [dependencyPackets[0].packetId]: { reviewerId: "different-reviewer" },
    });
    const result = await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, changedReceipts, signatures),
    );
    expect(result).toMatchObject({
      status: "invalid",
      reason: "trust-verification-failed",
      trustReason: "reviewer-key-mismatch",
    });
  });

  it("rejects missing, duplicate and unknown signature packet identities", async () => {
    const kit = buildReviewKit();
    const signatures = createSignatures(kit);
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), signatures.slice(0, -1)),
    )).toMatchObject({ status: "invalid", reason: "invalid-signature-inventory" });

    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), [...signatures, signatures[0]]),
    )).toMatchObject({ status: "invalid", reason: "invalid-signature-inventory" });

    const unknown = signatures.map((item, index) => index === 0
      ? { ...item, packetId: "f".repeat(64) }
      : item,
    );
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), unknown),
    )).toMatchObject({ status: "invalid", reason: "invalid-signature-inventory" });
  });

  it("blocks incomplete or revision-required dependency receipts before cryptographic verification", async () => {
    const kit = buildReviewKit();
    const incomplete = dependencyReceiptBatch([]);
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, incomplete, []),
    )).toMatchObject({
      status: "blocked",
      reason: "dependency-receipts-incomplete",
      promotionAllowed: false,
    });

    const revised = dependencyReceiptBatch(dependencyPackets, {
      [dependencyPackets[0].packetId]: {
        decision: "revision-required",
        checklist: { dependencyCompleteness: false, spoilerCeiling: true },
        noteCodes: ["missing-prerequisite"],
      },
    });
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, revised, createSignatures(kit, revised)),
    )).toMatchObject({
      status: "blocked",
      reason: "dependency-review-needs-revision",
      promotionAllowed: false,
    });
  });

  it("rejects revoked reviewer keys and an altered root signature", async () => {
    const kit = buildReviewKit();
    const signatures = createSignatures(kit);
    const revokedRegistry = createRegistry({
      status: "revoked",
      revokedAt: "2026-11-10T00:00:00.000Z",
    });
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), signatures, revokedRegistry),
    )).toMatchObject({
      status: "invalid",
      reason: "trust-verification-failed",
      trustReason: "key-revoked",
    });

    const registry = createRegistry();
    const tamperedRegistry = {
      ...registry,
      rootSignature: { ...registry.rootSignature, signatureHex: "0".repeat(128) },
    };
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), signatures, tamperedRegistry),
    )).toMatchObject({
      status: "invalid",
      reason: "trust-verification-failed",
      trustReason: "registry-signature-invalid",
    });
  });

  it("rejects a modified review kit and accessor-backed signature entries without invoking getters", async () => {
    const kit = buildReviewKit();
    expect(await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput({ ...kit, fingerprint: "0".repeat(64) }, dependencyReceiptBatch(), []),
    )).toMatchObject({ status: "invalid", reason: "invalid-review-kit" });

    let getterCalled = false;
    const hostileSignature = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(hostileSignature, "schemaVersion", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 1;
      },
    });
    Object.defineProperties(hostileSignature, {
      algorithm: { enumerable: true, value: "Ed25519" },
      packetId: { enumerable: true, value: dependencyPackets[0].packetId },
      keyId: { enumerable: true, value: reviewerKey.keyId },
      signatureHex: { enumerable: true, value: "0".repeat(128) },
    });
    const result = await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(kit, dependencyReceiptBatch(), [hostileSignature]),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-signature-inventory" });
    expect(getterCalled).toBe(false);
  });

  it("keeps a cryptographically verified overlay explicitly separate from production authority", async () => {
    const result = await verifyHoidEditorialClaimDependencyReviewAuthorization(
      verificationInput(),
    );
    expect(result.status).toBe("verified");
    expect(result).toMatchObject({
      dependencyReviewAuthorized: true,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });
});
