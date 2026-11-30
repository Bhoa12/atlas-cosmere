import {
  authorizeHoidExactUnitEvidence,
  type HoidExactUnitEvidencePolicy,
} from "./unitEvidenceAuthorizationV2";
import {
  verifyHoidExactUnitClaimSignatures,
  type HoidSignedExactUnitClaimPackage,
} from "./exactUnitClaimSignatures";
import type {
  HoidApprovedClaimReviewSignatureContext,
  HoidEd25519VerificationPort,
  HoidReviewerTrustRegistry,
  HoidReviewerTrustRootKey,
} from "./editorialReviewSignatures";
import type {
  HoidExactClaimPackage,
} from "./exactUnitEvidenceRuntime";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import {
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressSnapshot,
} from "./unitProgressLedger";
import { isHoidKnowledgeKind, type HoidKnowledgeKind } from "./knowledgeKinds";
import { sha256Hex } from "./sha256";

const CONFIG_KEYS = [
  "coordinator",
  "signedPackages",
  "context",
  "trustRegistry",
  "rootKey",
  "verifier",
  "now",
  "minimumRegistryRevision",
] as const;
const MAX_PACKAGES = 512;
const MAX_SELECTED_ALIASES = 64;
const ALIAS_PATTERN = /^(?:c|e)[0-9]{1,5}$/u;

type DataRecord = Record<string, unknown>;

function exactRecord(
  value: unknown,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[] = allowedKeys,
): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))) return null;

    const record = Object.create(null) as DataRecord;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      record[key] = descriptor.value;
    }
    if (requiredKeys.some(key => !Object.prototype.hasOwnProperty.call(record, key))) return null;
    return record;
  } catch {
    return null;
  }
}

function canonicalAliasSelection(value: unknown): readonly string[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length < 1 ||
      value.length > MAX_SELECTED_ALIASES ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const aliases: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true ||
        typeof descriptor.value !== "string" ||
        !ALIAS_PATTERN.test(descriptor.value) ||
        seen.has(descriptor.value)
      ) return null;
      aliases.push(descriptor.value);
      seen.add(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) {
        return null;
      }
    }
    return Object.freeze(aliases);
  } catch {
    return null;
  }
}

function snapshotFingerprint(snapshot: HoidUnitProgressSnapshot): string {
  return sha256Hex(JSON.stringify(snapshot));
}

function sameSnapshot(left: HoidUnitProgressSnapshot, right: HoidUnitProgressSnapshot): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function policyForEvidence(
  policies: readonly HoidExactUnitEvidencePolicy[],
): ReadonlyMap<string, HoidExactUnitEvidencePolicy> {
  return new Map(policies.map(policy => [policy.evidenceId, policy]));
}

export type HoidNarrativeGraphEvidenceNode = Readonly<{
  id: string;
  kind: "evidence";
  evidenceKind: HoidKnowledgeKind;
  aliases: readonly string[];
  summary: string;
  referencedAsEntity: boolean;
}>;

export type HoidNarrativeGraphClaimNode = Readonly<{
  id: string;
  kind: "claim";
  text: string;
  intent: "explain" | "recommend" | "context";
  assertionKind?: string;
}>;

export type HoidNarrativeGraphNode =
  | HoidNarrativeGraphEvidenceNode
  | HoidNarrativeGraphClaimNode;

export type HoidNarrativeGraphEdge = Readonly<{
  id: string;
  from: string;
  to: string;
  relation: "supports-claim" | "references-entity";
}>;

/**
 * Provider-facing graph view. It contains only evidence and claims that passed
 * exact-unit source, first-safe-appearance, unlock, signature and live-progress
 * checks. It deliberately omits work IDs, chapter references, evidence IDs,
 * claim IDs, source hashes and trust-registry details.
 */
export type HoidNarrativeKnowledgeGraphProviderView = Readonly<{
  schemaVersion: 1;
  kind: "hoid-narrative-knowledge-graph-view";
  nodes: readonly HoidNarrativeGraphNode[];
  edges: readonly HoidNarrativeGraphEdge[];
}>;

export type HoidNarrativeGraphAliasResolution =
  | Readonly<{ status: "resolved"; ids: readonly string[] }>
  | Readonly<{ status: "invalid"; reason: "invalid-selection" | "unknown-alias" }>;

export type HoidNarrativeGraphClaimEvidenceResolution =
  | Readonly<{
      status: "resolved";
      claims: readonly Readonly<{ claimId: string; evidenceIds: readonly string[]; entityIds: readonly string[] }>[];
    }>
  | Readonly<{ status: "invalid"; reason: "invalid-selection" | "unknown-alias" }>;

export type HoidNarrativeKnowledgeGraphProjection = Readonly<{
  schemaVersion: 1;
  kind: "hoid-narrative-knowledge-graph-projection";
  progressRevision: number;
  progressFingerprint: string;
  trustRegistryRevision: number;
  fingerprint: string;
  toProviderView(): HoidNarrativeKnowledgeGraphProviderView;
  resolveSelectedClaimAliases(aliases: unknown): HoidNarrativeGraphAliasResolution;
  resolveSelectedClaimEvidence(aliases: unknown): HoidNarrativeGraphClaimEvidenceResolution;
}>;

const AUTHENTIC_NARRATIVE_PROJECTIONS = new WeakSet<object>();

export function isHoidNarrativeKnowledgeGraphProjection(
  value: unknown,
): value is HoidNarrativeKnowledgeGraphProjection {
  try {
    return value !== null &&
      typeof value === "object" &&
      AUTHENTIC_NARRATIVE_PROJECTIONS.has(value as object);
  } catch {
    return false;
  }
}

export type HoidNarrativeKnowledgeGraphResult =
  | Readonly<{
      status: "ready";
      projection: HoidNarrativeKnowledgeGraphProjection;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "withheld";
      reason: "no-visible-claims" | "progress-changed";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "blocked";
      reason:
        | "invalid-config"
        | "signature-verification-failed"
        | "progress-unavailable"
        | "invalid-progress"
        | "conflicting-evidence-identity"
        | "internal-error";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

type ProjectionPrivateState = Readonly<{
  providerView: HoidNarrativeKnowledgeGraphProviderView;
  claimIdsByAlias: ReadonlyMap<string, string>;
  claimEvidenceIdsByAlias: ReadonlyMap<string, readonly string[]>;
  claimEntityIdsByAlias: ReadonlyMap<string, readonly string[]>;
}>;

function createProjection(
  progress: HoidUnitProgressSnapshot,
  trustRegistryRevision: number,
  visiblePackages: readonly HoidExactClaimPackage[],
): HoidNarrativeKnowledgeGraphProjection {
  const evidenceById = new Map<string, HoidExactClaimPackage["evidence"][number]>();
  const claimById = new Map<string, HoidExactClaimPackage["claim"]>();
  const entityEvidenceIds = new Set<string>();

  for (const item of visiblePackages) {
    claimById.set(item.claim.id, item.claim);
    for (const evidence of item.evidence) evidenceById.set(evidence.id, evidence);
    for (const entityId of item.claim.entityIds ?? []) entityEvidenceIds.add(entityId);
  }

  const evidenceIds = [...evidenceById.keys()].sort();
  const claimIds = [...claimById.keys()].sort();
  const claimIdsByAlias = new Map<string, string>();
  const evidenceAliasById = new Map<string, string>();
  const claimAliasById = new Map<string, string>();

  evidenceIds.forEach((id, index) => {
    const alias = "e" + String(index);
    evidenceAliasById.set(id, alias);
  });
  const claimEvidenceIdsByAlias = new Map<string, readonly string[]>();
  const claimEntityIdsByAlias = new Map<string, readonly string[]>();
  claimIds.forEach((id, index) => {
    const alias = "c" + String(index);
    claimIdsByAlias.set(alias, id);
    claimAliasById.set(id, alias);
    const claim = claimById.get(id);
    if (claim) {
      claimEvidenceIdsByAlias.set(alias, Object.freeze([...claim.evidenceIds].sort()));
      claimEntityIdsByAlias.set(alias, Object.freeze([...(claim.entityIds ?? [])].sort()));
    }
  });

  const nodes: HoidNarrativeGraphNode[] = [];
  for (const evidenceId of evidenceIds) {
    const evidence = evidenceById.get(evidenceId);
    const alias = evidenceAliasById.get(evidenceId);
    if (!evidence || !alias || !isHoidKnowledgeKind(evidence.kind)) continue;
    nodes.push(Object.freeze({
      id: alias,
      kind: "evidence",
      evidenceKind: evidence.kind,
      aliases: Object.freeze([...evidence.aliases]),
      summary: evidence.summary,
      referencedAsEntity: entityEvidenceIds.has(evidenceId),
    }));
  }
  for (const claimId of claimIds) {
    const claim = claimById.get(claimId);
    const alias = claimAliasById.get(claimId);
    if (!claim || !alias) continue;
    nodes.push(Object.freeze({
      id: alias,
      kind: "claim",
      text: claim.text,
      intent: claim.intent,
      ...(claim.assertionKind ? { assertionKind: claim.assertionKind } : {}),
    }));
  }

  const edges: HoidNarrativeGraphEdge[] = [];
  for (const item of visiblePackages) {
    const claimAlias = claimAliasById.get(item.claim.id);
    if (!claimAlias) continue;
    for (const evidenceId of item.claim.evidenceIds) {
      const evidenceAlias = evidenceAliasById.get(evidenceId);
      if (!evidenceAlias) continue;
      edges.push(Object.freeze({
        id: "r" + String(edges.length),
        from: evidenceAlias,
        to: claimAlias,
        relation: "supports-claim",
      }));
    }
    for (const entityId of item.claim.entityIds ?? []) {
      const evidenceAlias = evidenceAliasById.get(entityId);
      if (!evidenceAlias) continue;
      edges.push(Object.freeze({
        id: "r" + String(edges.length),
        from: claimAlias,
        to: evidenceAlias,
        relation: "references-entity",
      }));
    }
  }

  const frozenNodes = Object.freeze(nodes);
  const frozenEdges = Object.freeze(edges);
  const progressFingerprint = snapshotFingerprint(progress);
  const fingerprint = sha256Hex(JSON.stringify([
    "hoid-narrative-knowledge-graph-projection-v1",
    progress.revision,
    progressFingerprint,
    trustRegistryRevision,
    frozenNodes,
    frozenEdges,
  ]));
  const providerView: HoidNarrativeKnowledgeGraphProviderView = Object.freeze({
    schemaVersion: 1,
    kind: "hoid-narrative-knowledge-graph-view",
    nodes: frozenNodes,
    edges: frozenEdges,
  });
  const privateState: ProjectionPrivateState = Object.freeze({
    providerView,
    claimIdsByAlias,
    claimEvidenceIdsByAlias,
    claimEntityIdsByAlias,
  });

  const projection: HoidNarrativeKnowledgeGraphProjection = Object.freeze({
    schemaVersion: 1 as const,
    kind: "hoid-narrative-knowledge-graph-projection" as const,
    progressRevision: progress.revision,
    progressFingerprint,
    trustRegistryRevision,
    fingerprint,
    toProviderView: () => privateState.providerView,
    resolveSelectedClaimAliases: (input: unknown): HoidNarrativeGraphAliasResolution => {
      const aliases = canonicalAliasSelection(input);
      if (!aliases) return Object.freeze({ status: "invalid", reason: "invalid-selection" });
      const ids: string[] = [];
      for (const alias of aliases) {
        const id = privateState.claimIdsByAlias.get(alias);
        if (!id) return Object.freeze({ status: "invalid", reason: "unknown-alias" });
        ids.push(id);
      }
      return Object.freeze({ status: "resolved", ids: Object.freeze(ids) });
    },
    resolveSelectedClaimEvidence: (input: unknown): HoidNarrativeGraphClaimEvidenceResolution => {
      const aliases = canonicalAliasSelection(input);
      if (!aliases) return Object.freeze({ status: "invalid", reason: "invalid-selection" });
      const claims: Readonly<{ claimId: string; evidenceIds: readonly string[]; entityIds: readonly string[] }>[] = [];
      for (const alias of aliases) {
        const claimId = privateState.claimIdsByAlias.get(alias);
        const evidenceIds = privateState.claimEvidenceIdsByAlias.get(alias);
        const entityIds = privateState.claimEntityIdsByAlias.get(alias);
        if (!claimId || !evidenceIds || !entityIds) return Object.freeze({ status: "invalid", reason: "unknown-alias" });
        claims.push(Object.freeze({ claimId, evidenceIds, entityIds }));
      }
      return Object.freeze({ status: "resolved", claims: Object.freeze(claims) });
    },
  });
  AUTHENTIC_NARRATIVE_PROJECTIONS.add(projection);
  return projection;
}

/**
 * Build a progress-filtered, provider-neutral knowledge graph from signed
 * exact-unit claim packages. This is a retrieval projection, not an authority:
 * every selected claim must still pass the exact-unit answer runtime before
 * presentation.
 */
export async function createHoidNarrativeKnowledgeGraphProjection(
  input: unknown,
): Promise<HoidNarrativeKnowledgeGraphResult> {
  try {
    const config = exactRecord(input, CONFIG_KEYS);
    if (
      !config ||
      !(config.coordinator instanceof HoidUnitProgressCoordinator) ||
      !Array.isArray(config.signedPackages) ||
      config.signedPackages.length < 1 ||
      config.signedPackages.length > MAX_PACKAGES ||
      !config.context ||
      !config.trustRegistry ||
      !config.rootKey ||
      !config.verifier ||
      typeof config.now !== "string" ||
      typeof config.minimumRegistryRevision !== "number" ||
      !Number.isSafeInteger(config.minimumRegistryRevision) ||
      config.minimumRegistryRevision < 1
    ) return Object.freeze({
      status: "blocked",
      reason: "invalid-config",
      promotionAllowed: false,
      productionWritePerformed: false,
    });

    const verification = await verifyHoidExactUnitClaimSignatures(
      config.signedPackages as readonly HoidSignedExactUnitClaimPackage[],
      config.context as HoidApprovedClaimReviewSignatureContext,
      config.trustRegistry as HoidReviewerTrustRegistry,
      config.rootKey as HoidReviewerTrustRootKey,
      config.verifier as HoidEd25519VerificationPort,
      config.now,
      config.minimumRegistryRevision,
    );
    if (verification.status !== "verified") {
      return Object.freeze({
        status: "blocked",
        reason: "signature-verification-failed",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const before = await config.coordinator.refresh();
    if (before.status !== "ready") {
      return Object.freeze({
        status: "blocked",
        reason: "progress-unavailable",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    const validatedBefore = validateHoidUnitProgressSnapshot(before.snapshot);
    if (validatedBefore.status !== "valid") {
      return Object.freeze({
        status: "blocked",
        reason: "invalid-progress",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const evidenceIdentity = new Map<string, string>();
    const policyIdentity = new Map<string, string>();
    for (const item of verification.packages) {
      const policies = policyForEvidence(item.policies);
      for (const evidence of item.evidence) {
        const policy = policies.get(evidence.id);
        if (!policy) {
          return Object.freeze({
            status: "blocked",
            reason: "conflicting-evidence-identity",
            promotionAllowed: false,
            productionWritePerformed: false,
          });
        }
        const evidenceDigest = JSON.stringify(evidence);
        const policyDigest = JSON.stringify(policy);
        const previousEvidence = evidenceIdentity.get(evidence.id);
        const previousPolicy = policyIdentity.get(evidence.id);
        if (
          (previousEvidence !== undefined && previousEvidence !== evidenceDigest) ||
          (previousPolicy !== undefined && previousPolicy !== policyDigest)
        ) {
          return Object.freeze({
            status: "blocked",
            reason: "conflicting-evidence-identity",
            promotionAllowed: false,
            productionWritePerformed: false,
          });
        }
        evidenceIdentity.set(evidence.id, evidenceDigest);
        policyIdentity.set(evidence.id, policyDigest);
      }
    }

    const visiblePackages: HoidExactClaimPackage[] = [];
    for (const item of verification.packages) {
      const policies = policyForEvidence(item.policies);
      let visible = true;
      for (const evidenceId of item.claim.evidenceIds) {
        const policy = policies.get(evidenceId);
        if (!policy) {
          return Object.freeze({
            status: "blocked",
            reason: "conflicting-evidence-identity",
            promotionAllowed: false,
            productionWritePerformed: false,
          });
        }
        const authorization = authorizeHoidExactUnitEvidence(before.snapshot, policy);
        if (authorization.status === "invalid") {
          return Object.freeze({
            status: "blocked",
            reason: "invalid-progress",
            promotionAllowed: false,
            productionWritePerformed: false,
          });
        }
        if (authorization.status !== "authorized") visible = false;
      }
      if (visible) visiblePackages.push(item);
    }

    const after = await config.coordinator.refresh();
    if (after.status !== "ready") {
      return Object.freeze({
        status: "blocked",
        reason: "progress-unavailable",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    const validatedAfter = validateHoidUnitProgressSnapshot(after.snapshot);
    if (validatedAfter.status !== "valid") {
      return Object.freeze({
        status: "blocked",
        reason: "invalid-progress",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    if (!sameSnapshot(validatedBefore.snapshot, validatedAfter.snapshot)) {
      return Object.freeze({
        status: "withheld",
        reason: "progress-changed",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    if (visiblePackages.length === 0) {
      return Object.freeze({
        status: "withheld",
        reason: "no-visible-claims",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const canonicalVisiblePackages = [...visiblePackages].sort((left, right) =>
      left.claim.id.localeCompare(right.claim.id));
    const projection = createProjection(
      validatedAfter.snapshot,
      verification.registryRevision,
      canonicalVisiblePackages,
    );
    return Object.freeze({
      status: "ready",
      projection,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  } catch {
    return Object.freeze({
      status: "blocked",
      reason: "internal-error",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
}
