import { describe, expect, it } from "vitest";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
  buildHoidReviewerTrustRegistrySigningMessage,
  type HoidReviewerTrustKey,
  type HoidReviewerTrustRegistryUnsigned,
} from "./editorialReviewSignatures";
import {
  buildHoidExactUnitClaimReviewSigningMessage,
  type HoidSignedExactUnitClaimPackage,
} from "./exactUnitClaimSignatures";
import {
  createHoidExactApprovedClaimAttestation,
  type HoidExactEvidenceRecord,
} from "./exactUnitClaimIntegrity";
import { createHoidChapterReference } from "./chapterReference";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import type { HoidExactUnitEvidencePolicy } from "./unitEvidenceAuthorizationV2";
import { createHoidNobleEd25519VerificationPort } from "./nobleEd25519VerificationAdapter";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import type {
  HoidUnitProgressSnapshot,
  HoidUnitProgressStore,
} from "./unitProgressLedger";
import { createHoidNarrativeKnowledgeGraphProjection } from "./narrativeKnowledgeGraph";
import { queryHoidNarrativeKnowledgeGraphProjection } from "./narrativeKnowledgeGraphQueryV2";

const REPOSITORY = "Bhoa12/atlas-cosmere";
const NOW = "2026-11-30T20:00:00.000Z";
const ROOT_SEED = Uint8Array.from(Array.from({ length: 32 }, (_, index) => index + 1));
const REVIEWER_SEED = Uint8Array.from(Array.from({ length: 32 }, (_, index) => index + 65));

function hex(value: Uint8Array): string {
  return Array.from(value, byte => byte.toString(16).padStart(2, "0")).join("");
}

function sign(message: string, seed: Uint8Array): string {
  return hex(ed25519.sign(new TextEncoder().encode(message), seed));
}

const rootKey = Object.freeze({
  keyId: "root-graph-tests",
  publicKeyHex: hex(ed25519.getPublicKey(ROOT_SEED)),
});

const reviewerKey: HoidReviewerTrustKey = Object.freeze({
  keyId: "reviewer-graph-1",
  reviewerId: "reviewer-graph",
  independenceDomain: "synthetic-graph-test-domain",
  algorithm: "Ed25519",
  publicKeyHex: hex(ed25519.getPublicKey(REVIEWER_SEED)),
  status: "active",
  validFrom: "2026-01-01T00:00:00.000Z",
  validUntil: "2027-01-01T00:00:00.000Z",
  revokedAt: null,
  allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
});

const context = Object.freeze({
  schemaVersion: 1 as const,
  repositoryFullName: REPOSITORY,
  pullRequestNumber: 446,
  baseRef: "feat/hoid-ia-core-run445",
  baseSha: "1bfbf755ae14461c33c40ce1c9086ad4558331fe",
  headRef: "feat/hoid-ia-core-run446",
  headSha: "a".repeat(40),
  promotionManifestPath: "editorial/promotion-manifest.json",
  promotionPlanFingerprint: "b".repeat(64),
  reviewBundleFingerprint: "c".repeat(64),
});

function reference(bookId: string, chapterNumber: number) {
  const result = createHoidChapterReference(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic graph reference unavailable");
  return result.reference;
}

function createRegistry() {
  const unsigned: HoidReviewerTrustRegistryUnsigned = Object.freeze({
    schemaVersion: 2,
    revision: 3,
    issuedAt: "2026-11-01T00:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
    keys: Object.freeze([reviewerKey]),
  });
  const message = buildHoidReviewerTrustRegistrySigningMessage(unsigned);
  if (!message) throw new Error("Synthetic graph registry invalid");
  return Object.freeze({
    ...unsigned,
    rootSignature: Object.freeze({
      algorithm: "Ed25519" as const,
      keyId: rootKey.keyId,
      signatureHex: sign(message, ROOT_SEED),
    }),
  });
}

function signedPackage(options: Readonly<{
  claimId: string;
  evidenceId: string;
  summary?: string;
  source?: ReturnType<typeof reference>;
  firstSafeAppearance?: ReturnType<typeof reference>;
  unlock?: ReturnType<typeof reference>;
}>): HoidSignedExactUnitClaimPackage {
  const evidence: HoidExactEvidenceRecord = Object.freeze({
    id: options.evidenceId,
    aliases: Object.freeze(["Entidad sintética Alfa"]),
    kind: "character",
    provenance: "verified",
    summary: options.summary ?? "Resumen editorial original y sintético para pruebas.",
  });
  const policy: HoidExactUnitEvidencePolicy = Object.freeze({
    schemaVersion: 2,
    evidenceId: options.evidenceId,
    source: options.source ?? reference("twok", 2),
    firstSafeAppearance: options.firstSafeAppearance ?? reference("twok", 2),
    unlock: options.unlock ?? reference("twok", 3),
  });
  const core = Object.freeze({
    id: options.claimId,
    text: "Afirmación editorial sintética para comprobar la proyección del grafo.",
    intent: "explain" as const,
    evidenceIds: Object.freeze([options.evidenceId]),
    entityIds: Object.freeze([options.evidenceId]),
    assertionKind: "relationship" as const,
  });
  const attestation = createHoidExactApprovedClaimAttestation(
    core,
    [evidence],
    [policy],
    Object.freeze({ reviewerId: reviewerKey.reviewerId, reviewedAt: "2026-11-28T10:00:00.000Z" }),
  );
  if (attestation.status !== "valid") throw new Error("Synthetic graph claim attestation failed");
  const claim = Object.freeze({
    ...core,
    integrity: attestation.integrity,
    review: attestation.review,
  });
  const unsigned = Object.freeze({
    claim,
    evidence: Object.freeze([evidence]),
    policies: Object.freeze([policy]),
  });
  const message = buildHoidExactUnitClaimReviewSigningMessage(unsigned, context, reviewerKey.keyId);
  if (!message) throw new Error("Synthetic graph claim signing message invalid");
  return Object.freeze({
    ...unsigned,
    signature: Object.freeze({
      schemaVersion: 2 as const,
      algorithm: "Ed25519" as const,
      keyId: reviewerKey.keyId,
      signatureHex: sign(message, REVIEWER_SEED),
    }),
  });
}


function signedRelationshipPackage(options: Readonly<{
  claimId: string;
  sourceEvidenceId: string;
  targetEvidenceId: string;
}>): HoidSignedExactUnitClaimPackage {
  const evidence: readonly HoidExactEvidenceRecord[] = Object.freeze([
    Object.freeze({
      id: options.sourceEvidenceId,
      aliases: Object.freeze(["Entidad sintética origen"]),
      kind: "character",
      provenance: "verified",
      summary: "Resumen original sintético de la entidad origen.",
    }),
    Object.freeze({
      id: options.targetEvidenceId,
      aliases: Object.freeze(["Entidad sintética destino"]),
      kind: "character",
      provenance: "verified",
      summary: "Resumen original sintético de la entidad destino.",
    }),
  ]);
  const policies: readonly HoidExactUnitEvidencePolicy[] = Object.freeze([
    Object.freeze({
      schemaVersion: 2,
      evidenceId: options.sourceEvidenceId,
      source: reference("twok", 2),
      firstSafeAppearance: reference("twok", 2),
      unlock: reference("twok", 3),
    }),
    Object.freeze({
      schemaVersion: 2,
      evidenceId: options.targetEvidenceId,
      source: reference("twok", 2),
      firstSafeAppearance: reference("twok", 2),
      unlock: reference("twok", 3),
    }),
  ]);
  const core = Object.freeze({
    id: options.claimId,
    text: "Relación editorial sintética entre dos entidades de prueba.",
    intent: "explain" as const,
    evidenceIds: Object.freeze([options.sourceEvidenceId, options.targetEvidenceId]),
    entityIds: Object.freeze([options.sourceEvidenceId, options.targetEvidenceId]),
    assertionKind: "relationship" as const,
  });
  const attestation = createHoidExactApprovedClaimAttestation(
    core,
    evidence,
    policies,
    Object.freeze({ reviewerId: reviewerKey.reviewerId, reviewedAt: "2026-11-28T10:00:00.000Z" }),
  );
  if (attestation.status !== "valid") throw new Error("Synthetic relationship attestation failed");
  const claim = Object.freeze({
    ...core,
    integrity: attestation.integrity,
    review: attestation.review,
  });
  const unsigned = Object.freeze({ claim, evidence, policies });
  const message = buildHoidExactUnitClaimReviewSigningMessage(unsigned, context, reviewerKey.keyId);
  if (!message) throw new Error("Synthetic relationship signing message invalid");
  return Object.freeze({
    ...unsigned,
    signature: Object.freeze({
      schemaVersion: 2 as const,
      algorithm: "Ed25519" as const,
      keyId: reviewerKey.keyId,
      signatureHex: sign(message, REVIEWER_SEED),
    }),
  });
}

function cursor(bookId: string, chapterNumber: number) {
  const result = createHoidUnitProgressCursor(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic graph progress cursor unavailable");
  return result.cursor;
}

function progress(
  positions: readonly Readonly<{ bookId: string; cursor: ReturnType<typeof cursor>; order: number }>[],
  revision = 1,
): HoidUnitProgressSnapshot {
  return Object.freeze({
    schemaVersion: 3,
    revision,
    positions: Object.freeze(positions.map(position => Object.freeze(position))),
    updatedAt: NOW,
  });
}

class MemoryStore implements HoidUnitProgressStore {
  constructor(public value: HoidUnitProgressSnapshot) {}

  async read(): Promise<unknown> {
    return this.value;
  }

  async compareAndSwap(expectedRevision: number, next: HoidUnitProgressSnapshot): Promise<boolean> {
    if (this.value.revision !== expectedRevision) return false;
    this.value = next;
    return true;
  }
}

class SequencedStore implements HoidUnitProgressStore {
  private index = 0;

  constructor(private readonly snapshots: readonly HoidUnitProgressSnapshot[]) {}

  async read(): Promise<unknown> {
    const snapshot = this.snapshots[Math.min(this.index, this.snapshots.length - 1)];
    this.index += 1;
    return snapshot;
  }

  async compareAndSwap(): Promise<boolean> {
    return false;
  }
}

const verifier = createHoidNobleEd25519VerificationPort();

function buildInput(
  signedPackages: readonly HoidSignedExactUnitClaimPackage[],
  snapshot: HoidUnitProgressSnapshot,
  store?: HoidUnitProgressStore,
) {
  return {
    coordinator: new HoidUnitProgressCoordinator(store ?? new MemoryStore(snapshot)),
    signedPackages,
    context,
    trustRegistry: createRegistry(),
    rootKey,
    verifier,
    now: NOW,
    minimumRegistryRevision: 1,
  };
}

describe("Hoid exact-unit narrative knowledge graph", () => {
  it("projects only signed, fully unlocked claims and resolves opaque aliases internally", async () => {
    const source = signedPackage({ claimId: "claim.graph-alpha", evidenceId: "evidence.graph-alpha" });
    const input = buildInput(
      [source],
      progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]),
    );

    const result = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    const view = result.projection.toProviderView();
    expect(view.nodes).toHaveLength(2);
    expect(view.edges).toEqual([
      { id: "r0", from: "e0", to: "c0", relation: "supports-claim" },
      { id: "r1", from: "c0", to: "e0", relation: "references-entity" },
    ]);
    expect(view.nodes.map(node => node.id)).toEqual(["e0", "c0"]);
    expect(result.projection.resolveSelectedClaimAliases(["c0"])).toEqual({
      status: "resolved",
      ids: ["claim.graph-alpha"],
    });
    expect(result.projection.resolveSelectedClaimAliases(["c99"])).toEqual({
      status: "invalid",
      reason: "unknown-alias",
    });

    expect(result.projection.resolveSelectedClaimEvidence(["c0"])).toEqual({
      status: "resolved",
      claims: [{
        claimId: "claim.graph-alpha",
        evidenceIds: ["evidence.graph-alpha"],
        entityIds: ["evidence.graph-alpha"],
      }],
    });
    expect(result.projection.resolveSelectedClaimEvidence(["c99"])).toEqual({
      status: "invalid",
      reason: "unknown-alias",
    });

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("claim.graph-alpha");
    expect(serialized).not.toContain("evidence.graph-alpha");
    expect(serialized).not.toContain("twok");
    expect(serialized).not.toContain("chapterNumber");
    expect(serialized).not.toContain("reviewer-graph");
    expect(serialized).not.toContain("sourceDocumentSha256");
  });

  it("produces the same provider view when signed packages arrive in a different order", async () => {
    const first = signedPackage({ claimId: "claim.graph-a", evidenceId: "evidence.graph-a" });
    const second = signedPackage({ claimId: "claim.graph-b", evidenceId: "evidence.graph-b" });
    const snapshot = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]);
    const forward = await createHoidNarrativeKnowledgeGraphProjection(buildInput([first, second], snapshot));
    const reverse = await createHoidNarrativeKnowledgeGraphProjection(buildInput([second, first], snapshot));

    expect(forward.status).toBe("ready");
    expect(reverse.status).toBe("ready");
    if (forward.status !== "ready" || reverse.status !== "ready") return;
    expect(forward.projection.fingerprint).toBe(reverse.projection.fingerprint);
    expect(JSON.stringify(forward.projection.toProviderView())).toBe(
      JSON.stringify(reverse.projection.toProviderView()),
    );
  });

  it("withholds a claim until its exact unlock unit has been completed", async () => {
    const source = signedPackage({ claimId: "claim.graph-locked", evidenceId: "evidence.graph-locked" });
    const input = buildInput(
      [source],
      progress([{ bookId: "twok", cursor: cursor("twok", 3), order: 0 }]),
    );

    const result = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(result).toEqual({
      status: "withheld",
      reason: "no-visible-claims",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("requires every cross-work prerequisite instead of substituting progress order", async () => {
    const source = signedPackage({
      claimId: "claim.graph-cross-work",
      evidenceId: "evidence.graph-cross-work",
      firstSafeAppearance: reference("wor", 1),
    });
    const incomplete = await createHoidNarrativeKnowledgeGraphProjection(buildInput(
      [source],
      progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]),
    ));
    expect(incomplete.status).toBe("withheld");

    const complete = await createHoidNarrativeKnowledgeGraphProjection(buildInput(
      [source],
      progress([
        { bookId: "twok", cursor: cursor("twok", 4), order: 0 },
        { bookId: "wor", cursor: cursor("wor", 2), order: 1 },
      ]),
    ));
    expect(complete.status).toBe("ready");
  });

  it("rejects conflicting reuse of one evidence identity across signed packages", async () => {
    const first = signedPackage({
      claimId: "claim.graph-first",
      evidenceId: "evidence.graph-shared",
      summary: "Resumen original A.",
    });
    const second = signedPackage({
      claimId: "claim.graph-second",
      evidenceId: "evidence.graph-shared",
      summary: "Resumen original B.",
    });
    const result = await createHoidNarrativeKnowledgeGraphProjection(buildInput(
      [first, second],
      progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]),
    ));
    expect(result).toEqual({
      status: "blocked",
      reason: "conflicting-evidence-identity",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("discards the graph if durable progress changes during projection", async () => {
    const source = signedPackage({ claimId: "claim.graph-race", evidenceId: "evidence.graph-race" });
    const first = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }], 1);
    const second = progress([{ bookId: "twok", cursor: cursor("twok", 5), order: 0 }], 2);
    const store = new SequencedStore([first, second]);
    const result = await createHoidNarrativeKnowledgeGraphProjection(buildInput([source], first, store));
    expect(result).toEqual({
      status: "withheld",
      reason: "progress-changed",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("fails closed when the progress coordinator throws", async () => {
    const source = signedPackage({ claimId: "claim.graph-broken-host", evidenceId: "evidence.graph-broken-host" });
    const input = buildInput(
      [source],
      progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]),
    );
    const brokenCoordinator = Object.create(
      HoidUnitProgressCoordinator.prototype,
    ) as HoidUnitProgressCoordinator;
    const result = await createHoidNarrativeKnowledgeGraphProjection({
      ...input,
      coordinator: brokenCoordinator,
    });
    expect(result).toEqual({
      status: "blocked",
      reason: "internal-error",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("does not construct a graph from an invalid reviewer signature", async () => {
    const source = signedPackage({ claimId: "claim.graph-invalid", evidenceId: "evidence.graph-invalid" });
    const tampered = Object.freeze({
      ...source,
      signature: Object.freeze({ ...source.signature, signatureHex: "0".repeat(128) }),
    });
    const result = await createHoidNarrativeKnowledgeGraphProjection(buildInput(
      [tampered],
      progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]),
    ));
    expect(result).toEqual({
      status: "blocked",
      reason: "signature-verification-failed",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("finds deterministic directed entity paths and returns only opaque aliases", async () => {
    const first = signedRelationshipPackage({
      claimId: "claim.graph-link-a",
      sourceEvidenceId: "evidence.graph-link-a",
      targetEvidenceId: "evidence.graph-link-b",
    });
    const second = signedRelationshipPackage({
      claimId: "claim.graph-link-b",
      sourceEvidenceId: "evidence.graph-link-a",
      targetEvidenceId: "evidence.graph-link-b",
    });
    const snapshot = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]);
    const input = buildInput([second, first], snapshot);
    const built = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(built.status).toBe("ready");
    if (built.status !== "ready") return;

    const result = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: built.projection,
      coordinator: input.coordinator,
      query: {
        fromEvidenceAlias: "e0",
        toEvidenceAlias: "e1",
        maxDepth: 2,
        maxPaths: 1,
      },
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.paths).toEqual([
      { nodeAliases: ["e0", "c0", "e1"], claimAliases: ["c0"] },
    ]);
    expect(result.truncated).toBe(true);
    expect(JSON.stringify(result)).not.toContain("claim.graph-link");
    expect(JSON.stringify(result)).not.toContain("evidence.graph-link");
    expect(built.projection.resolveSelectedClaimAliases(result.paths[0].claimAliases)).toEqual({
      status: "resolved",
      ids: ["claim.graph-link-a"],
    });
  });

  it("withholds a path when the durable progress snapshot is stale", async () => {
    const source = signedRelationshipPackage({
      claimId: "claim.graph-stale",
      sourceEvidenceId: "evidence.graph-stale-a",
      targetEvidenceId: "evidence.graph-stale-b",
    });
    const initial = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }], 1);
    const store = new MemoryStore(initial);
    const input = buildInput([source], initial, store);
    const built = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(built.status).toBe("ready");
    if (built.status !== "ready") return;

    store.value = progress([{ bookId: "twok", cursor: cursor("twok", 5), order: 0 }], 2);
    const result = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: built.projection,
      coordinator: input.coordinator,
      query: { fromEvidenceAlias: "e0", toEvidenceAlias: "e1" },
    });
    expect(result).toEqual({
      status: "withheld",
      reason: "stale-projection",
      productionWritePerformed: false,
    });
  });

  it("rejects a copied projection object that did not originate from the signed graph builder", async () => {
    const source = signedRelationshipPackage({
      claimId: "claim.graph-forged",
      sourceEvidenceId: "evidence.graph-forged-a",
      targetEvidenceId: "evidence.graph-forged-b",
    });
    const snapshot = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]);
    const input = buildInput([source], snapshot);
    const built = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(built.status).toBe("ready");
    if (built.status !== "ready") return;

    const copied = Object.freeze({ ...built.projection });
    const result = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: copied,
      coordinator: input.coordinator,
      query: { fromEvidenceAlias: "e0", toEvidenceAlias: "e1" },
    });
    expect(result).toEqual({
      status: "blocked",
      reason: "invalid-input",
      productionWritePerformed: false,
    });
  });

  it("rejects unbounded query parameters before returning any path", async () => {
    const source = signedRelationshipPackage({
      claimId: "claim.graph-budget",
      sourceEvidenceId: "evidence.graph-budget-a",
      targetEvidenceId: "evidence.graph-budget-b",
    });
    const snapshot = progress([{ bookId: "twok", cursor: cursor("twok", 4), order: 0 }]);
    const input = buildInput([source], snapshot);
    const built = await createHoidNarrativeKnowledgeGraphProjection(input);
    expect(built.status).toBe("ready");
    if (built.status !== "ready") return;

    const result = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: built.projection,
      coordinator: input.coordinator,
      query: {
        fromEvidenceAlias: "e0",
        toEvidenceAlias: "e1",
        maxDepth: 99,
        maxPaths: 999,
      },
    });
    expect(result).toEqual({
      status: "blocked",
      reason: "invalid-query",
      productionWritePerformed: false,
    });
  });

});
