import {
  authorizeHoidTrustedHostSignedEditorialBundlePromotion,
  type HoidTrustedHostPromotionInput,
} from "./trustedHostPromotionAuthority";
import {
  loadHoidTrustedHostBootstrap,
} from "./trustedHostBootstrap";
import {
  validateHoidEditorialBundlePromotionPlan,
  type HoidEditorialBundlePromotionPlan,
} from "./editorialBundlePromotionAuthority";
import {
  createHoidNarrativeKnowledgeGraphProjection,
  type HoidNarrativeKnowledgeGraphProjection,
} from "./narrativeKnowledgeGraph";
import type { HoidSignedExactUnitClaimPackage } from "./exactUnitClaimSignatures";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";

const INPUT_KEYS = ["promotionInput", "coordinator", "signedPackages"] as const;
const PROMOTION_INPUT_KEYS = [
  "plan", "context", "request", "signatureBatch", "trustRegistry", "verifier", "now",
  "revisionStore", "progressSnapshot", "sourceControlPort", "progressPort", "bootstrapPort",
  "expectedRepositoryFullName", "bundleReviewAttestations",
] as const;
const PROMOTION_CONTEXT_KEYS = ["reviewManifest", "knowledgeManifest", "source", "receipts"] as const;
const REQUEST_KEYS = [
  "schemaVersion", "repositoryFullName", "pullRequestNumber", "expectedBaseRef", "expectedBaseSha",
  "expectedHeadRef", "expectedHeadSha", "promotionManifestPath", "minimumApprovals",
  "requireCodeOwnerReview", "requireDismissStaleReviews", "requireEnforcedAdmins",
] as const;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;
const REF_PATTERN = /^[A-Za-z0-9_./-]{1,255}$/u;
const COMMIT_PATTERN = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/u;
const PATH_PATTERN = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9_./-]{1,240}$/u;
const MAX_PACKAGES = 512;

type DataRecord = Record<string, unknown>;

function exactRecord(value: unknown, allowedKeys: readonly string[]): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (
      keys.length !== allowedKeys.length ||
      keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))
    ) return null;
    const output = Object.create(null) as DataRecord;
    for (const key of allowedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output[key] = descriptor.value;
    }
    return output;
  } catch {
    return null;
  }
}

function ownValue(value: unknown, key: string): unknown {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor &&
      Object.prototype.hasOwnProperty.call(descriptor, "value") &&
      descriptor.enumerable === true
      ? descriptor.value
      : undefined;
  } catch {
    return undefined;
  }
}

function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  try {
    return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
  } catch {
    return false;
  }
}

function denseArray(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length < minimum ||
      value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) {
        return null;
      }
    }
    return Object.freeze(output);
  } catch {
    return null;
  }
}

function stringField(value: unknown, key: string): string | null {
  const field = ownValue(value, key);
  return typeof field === "string" ? field : null;
}

function numberField(value: unknown, key: string): number | null {
  const field = ownValue(value, key);
  return typeof field === "number" && Number.isSafeInteger(field) ? field : null;
}

function booleanField(value: unknown, key: string): boolean | null {
  const field = ownValue(value, key);
  return typeof field === "boolean" ? field : null;
}

function validUniqueIds(value: unknown, minimum: number, maximum: number): boolean {
  const items = denseArray(value, minimum, maximum);
  if (!items) return false;
  const seen = new Set<string>();
  for (const item of items) {
    if (
      typeof item !== "string" ||
      !/^[A-Za-z0-9_.-]{1,100}$/u.test(item) ||
      seen.has(item)
    ) return false;
    seen.add(item);
  }
  return true;
}

function validSortedIds(value: unknown, minimum: number, maximum: number): boolean {
  const items = denseArray(value, minimum, maximum);
  if (!items || !validUniqueIds(value, minimum, maximum)) return false;
  for (let index = 1; index < items.length; index += 1) {
    if ((items[index - 1] as string) >= (items[index] as string)) return false;
  }
  return true;
}

function canonicalPromotionInput(value: unknown): Readonly<{
  input: HoidTrustedHostPromotionInput;
  record: DataRecord;
  plan: HoidEditorialBundlePromotionPlan;
  request: DataRecord;
  sourceClaims: readonly unknown[];
  now: string;
  repositoryFullName: string;
}> | null {
  const raw = exactRecord(value, PROMOTION_INPUT_KEYS);
  if (!raw) return null;
  const planValidation = validateHoidEditorialBundlePromotionPlan(raw.plan);
  if (planValidation.status !== "valid") return null;
  const request = exactRecord(raw.request, REQUEST_KEYS);
  const context = exactRecord(raw.context, PROMOTION_CONTEXT_KEYS);
  const source = context ? exactRecord(context.source, ["summaries", "claims", "entities", "relationships"]) : null;
  const sourceClaims = source ? denseArray(source.claims, 0, 512) : null;
  const now = raw.now;
  const repositoryFullName = raw.expectedRepositoryFullName;
  if (
    !request ||
    !context ||
    !source ||
    !sourceClaims ||
    request.schemaVersion !== 2 ||
    typeof request.repositoryFullName !== "string" ||
    !REPOSITORY_PATTERN.test(request.repositoryFullName) ||
    request.repositoryFullName !== repositoryFullName ||
    !Number.isSafeInteger(request.pullRequestNumber) ||
    (request.pullRequestNumber as number) < 1 ||
    typeof request.expectedBaseRef !== "string" ||
    !REF_PATTERN.test(request.expectedBaseRef) ||
    typeof request.expectedBaseSha !== "string" ||
    !COMMIT_PATTERN.test(request.expectedBaseSha) ||
    typeof request.expectedHeadRef !== "string" ||
    !REF_PATTERN.test(request.expectedHeadRef) ||
    typeof request.expectedHeadSha !== "string" ||
    !COMMIT_PATTERN.test(request.expectedHeadSha) ||
    request.expectedBaseRef === request.expectedHeadRef ||
    request.expectedBaseSha === request.expectedHeadSha ||
    typeof request.promotionManifestPath !== "string" ||
    !PATH_PATTERN.test(request.promotionManifestPath) ||
    !Number.isSafeInteger(request.minimumApprovals) ||
    (request.minimumApprovals as number) < 2 ||
    (request.minimumApprovals as number) > 5 ||
    typeof request.requireCodeOwnerReview !== "boolean" ||
    typeof request.requireDismissStaleReviews !== "boolean" ||
    typeof request.requireEnforcedAdmins !== "boolean" ||
    typeof now !== "string" ||
    !isIsoTimestamp(now) ||
    typeof repositoryFullName !== "string" ||
    !REPOSITORY_PATTERN.test(repositoryFullName) ||
    raw.bootstrapPort === null ||
    raw.revisionStore === null ||
    raw.trustRegistry === null ||
    raw.verifier === null ||
    raw.sourceControlPort === null ||
    raw.progressPort === null ||
    !Array.isArray(raw.bundleReviewAttestations)
  ) return null;

  const sanitized = Object.freeze({
    plan: planValidation.plan,
    context: Object.freeze(context),
    request: Object.freeze(request),
    signatureBatch: raw.signatureBatch,
    trustRegistry: raw.trustRegistry,
    verifier: raw.verifier,
    now,
    revisionStore: raw.revisionStore,
    progressSnapshot: raw.progressSnapshot,
    sourceControlPort: raw.sourceControlPort,
    progressPort: raw.progressPort,
    bootstrapPort: raw.bootstrapPort,
    expectedRepositoryFullName: repositoryFullName,
    bundleReviewAttestations: raw.bundleReviewAttestations,
  }) as unknown as HoidTrustedHostPromotionInput;

  return Object.freeze({
    input: sanitized,
    record: raw,
    plan: planValidation.plan,
    request,
    sourceClaims,
    now,
    repositoryFullName,
  });
}

/**
 * Every exact-unit package must map to an atomic-claim draft included in the
 * same reviewed knowledge bundle. A valid signature over an unrelated claim
 * is not sufficient to attach that claim to this bundle.
 */
export function validateHoidNarrativeGraphPackageCoverage(
  signedPackagesInput: unknown,
  packetReferencesInput: unknown,
  sourceClaimsInput: unknown,
): boolean {
  const packages = denseArray(signedPackagesInput, 1, MAX_PACKAGES);
  const packets = denseArray(packetReferencesInput, 1, 2_048);
  const sourceClaims = denseArray(sourceClaimsInput, 0, 512);
  if (!packages || !packets || !sourceClaims) return false;
  const reviewedDraftIds = new Set<string>();
  for (const packet of packets) {
    const raw = exactRecord(packet, ["category", "draftId", "packetId", "contentSha256"]);
    if (
      !raw ||
      typeof raw.category !== "string" ||
      !["summary", "atomic-claim", "entity", "relationship"].includes(raw.category) ||
      typeof raw.draftId !== "string" ||
      typeof raw.packetId !== "string" ||
      typeof raw.contentSha256 !== "string" ||
      !SHA_PATTERN.test(raw.contentSha256)
    ) return false;
    if (raw.category === "atomic-claim") {
      if (reviewedDraftIds.has(raw.draftId)) return false;
      reviewedDraftIds.add(raw.draftId);
    }
  }
  if (reviewedDraftIds.size === 0) return false;
  const draftById = new Map<string, unknown>();
  for (const draft of sourceClaims) {
    const draftId = stringField(draft, "id");
    if (!draftId || !reviewedDraftIds.has(draftId) || draftById.has(draftId)) return false;
    draftById.set(draftId, draft);
  }
  const seenClaims = new Set<string>();
  for (const signedPackage of packages) {
    const claim = ownValue(signedPackage, "claim");
    const claimId = stringField(claim, "id");
    const draft = claimId ? draftById.get(claimId) : undefined;
    const evidenceIds = denseArray(ownValue(claim, "evidenceIds"), 0, 16);
    const draftEvidence = denseArray(ownValue(draft, "evidence"), 1, 8);
    const packageEvidence = denseArray(ownValue(signedPackage, "evidence"), 1, 16);
    const policies = denseArray(ownValue(signedPackage, "policies"), 1, 16);
    if (
      !claimId ||
      !reviewedDraftIds.has(claimId) ||
      !draft ||
      seenClaims.has(claimId) ||
      stringField(claim, "text") !== stringField(draft, "statement") ||
      stringField(claim, "intent") !== stringField(draft, "intent") ||
      stringField(claim, "assertionKind") !== stringField(draft, "assertionKind") ||
      !evidenceIds ||
      !draftEvidence ||
      !packageEvidence ||
      !policies ||
      evidenceIds.length !== draftEvidence.length ||
      packageEvidence.length !== evidenceIds.length ||
      policies.length !== evidenceIds.length
    ) return false;
    seenClaims.add(claimId);
  }
  return true;
}

export type HoidNarrativeGraphPromotionEnvelope = Readonly<{
  repositoryFullName: string;
  pullRequestNumber: number;
  promotionPlanFingerprint: string;
  reviewBundleFingerprint: string;
  independentReviewerCount: number;
  trustRegistryRevision: number;
  minimumRegistryRevision: number;
  verifiedReceiptCount: number;
}>;

export type HoidNarrativeGraphPromotionEnvelopeValidation =
  | Readonly<{ status: "valid"; envelope: HoidNarrativeGraphPromotionEnvelope }>
  | Readonly<{ status: "invalid"; reason: "promotion-envelope-mismatch" }>;

/**
 * Validate the result returned by the trusted host. The envelope proves that
 * whole-bundle quorum, packet signatures, protected GitHub review and the
 * rollback-resistant trust revision all agreed on the same plan. It does not
 * mean that the PR has been merged or that production activation occurred.
 */
export function validateHoidNarrativeGraphPromotionEnvelope(
  promotionResult: unknown,
  planInput: unknown,
  requestInput: unknown,
): HoidNarrativeGraphPromotionEnvelopeValidation {
  const planValidation = validateHoidEditorialBundlePromotionPlan(planInput);
  const request = exactRecord(requestInput, REQUEST_KEYS);
  if (planValidation.status !== "valid" || !request) {
    return Object.freeze({ status: "invalid", reason: "promotion-envelope-mismatch" });
  }
  const plan = planValidation.plan;
  const revisionBound = ownValue(promotionResult, "authorization");
  const signedAuthorization = ownValue(revisionBound, "authorization");
  const quorum = ownValue(promotionResult, "bundleReviewQuorum");
  const persistedMinimum = numberField(promotionResult, "persistedMinimumRegistryRevision");
  const configuredMinimum = numberField(promotionResult, "configuredMinimumRegistryRevision");
  const bootstrapFingerprint = stringField(promotionResult, "bootstrapFingerprint");
  const trustRegistryRevision = numberField(revisionBound, "trustRegistryRevision");
  const revisionFloor = numberField(revisionBound, "minimumRegistryRevision");
  const minimumPersisted = ownValue(revisionBound, "minimumRevisionPersisted");
  const requiredApprovals = numberField(signedAuthorization, "requiredApprovals");
  const independentReviewers = numberField(signedAuthorization, "independentReviewerCount");
  const verifiedReceipts = numberField(signedAuthorization, "verifiedReceiptCount");
  const quorumIndependent = numberField(quorum, "independentReviewerCount");
  const quorumVerified = numberField(quorum, "verifiedReviewerCount");
  const quorumRevision = numberField(quorum, "progressRevision");

  const valid =
    stringField(promotionResult, "status") === "ready-for-maintainer-commit" &&
    booleanField(promotionResult, "promotionAllowed") === false &&
    booleanField(promotionResult, "productionWritePerformed") === false &&
    SHA_PATTERN.test(bootstrapFingerprint ?? "") &&
    persistedMinimum !== null &&
    configuredMinimum !== null &&
    persistedMinimum >= configuredMinimum &&
    stringField(revisionBound, "status") === "ready-for-maintainer-commit" &&
    booleanField(revisionBound, "minimumRevisionPersisted") === true &&
    booleanField(revisionBound, "promotionAllowed") === false &&
    booleanField(revisionBound, "productionWritePerformed") === false &&
    revisionFloor === persistedMinimum &&
    trustRegistryRevision !== null &&
    trustRegistryRevision >= persistedMinimum &&
    stringField(signedAuthorization, "status") === "ready-for-maintainer-commit" &&
    stringField(signedAuthorization, "repositoryFullName") === request.repositoryFullName &&
    numberField(signedAuthorization, "pullRequestNumber") === request.pullRequestNumber &&
    stringField(signedAuthorization, "baseSha") === request.expectedBaseSha &&
    stringField(signedAuthorization, "headSha") === request.expectedHeadSha &&
    stringField(signedAuthorization, "promotionPlanFingerprint") === plan.fingerprint &&
    stringField(signedAuthorization, "reviewBundleFingerprint") === plan.reviewBundleFingerprint &&
    stringField(signedAuthorization, "receiptsFingerprint") === plan.receiptsFingerprint &&
    booleanField(signedAuthorization, "protectedReviewVerified") === true &&
    booleanField(signedAuthorization, "editorialReviewComplete") === true &&
    booleanField(signedAuthorization, "promotionAllowed") === false &&
    booleanField(signedAuthorization, "productionWritePerformed") === false &&
    requiredApprovals !== null &&
    requiredApprovals >= 2 &&
    requiredApprovals <= 5 &&
    independentReviewers !== null &&
    independentReviewers >= requiredApprovals &&
    verifiedReceipts === plan.packetCount &&
    validUniqueIds(ownValue(signedAuthorization, "authenticatedReceiptReviewerIds"), requiredApprovals, 128) &&
    validUniqueIds(ownValue(signedAuthorization, "approvalReviewerIds"), requiredApprovals, 128) &&
    stringField(quorum, "status") === "verified" &&
    stringField(quorum, "reviewBundleFingerprint") === plan.reviewBundleFingerprint &&
    stringField(quorum, "promotionPlanFingerprint") === plan.fingerprint &&
    quorumRevision === plan.progressRevision &&
    quorumVerified !== null &&
    quorumVerified >= requiredApprovals &&
    quorumIndependent !== null &&
    quorumIndependent >= requiredApprovals &&
    validSortedIds(ownValue(quorum, "reviewerIds"), requiredApprovals, 8) &&
    numberField(signedAuthorization, "trustRegistryRevision") === trustRegistryRevision &&
    SHA_PATTERN.test(stringField(signedAuthorization, "signatureBatchFingerprint") ?? "") &&
    booleanField(quorum, "promotionAllowed") === false &&
    booleanField(quorum, "productionWritePerformed") === false;

  if (!valid || persistedMinimum === null || trustRegistryRevision === null ||
      independentReviewers === null || verifiedReceipts === null) {
    return Object.freeze({ status: "invalid", reason: "promotion-envelope-mismatch" });
  }

  return Object.freeze({
    status: "valid",
    envelope: Object.freeze({
      repositoryFullName: request.repositoryFullName as string,
      pullRequestNumber: request.pullRequestNumber as number,
      promotionPlanFingerprint: plan.fingerprint,
      reviewBundleFingerprint: plan.reviewBundleFingerprint,
      independentReviewerCount: independentReviewers,
      trustRegistryRevision,
      minimumRegistryRevision: persistedMinimum,
      verifiedReceiptCount: verifiedReceipts,
    }),
  });
}

export type HoidTrustedNarrativeKnowledgeGraphPreviewResult =
  | Readonly<{
      status: "review-authorized-preview";
      projection: HoidNarrativeKnowledgeGraphProjection;
      envelope: HoidNarrativeGraphPromotionEnvelope;
      productionActivation: "not-activated";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "withheld";
      reason: "no-visible-claims" | "progress-changed";
      productionActivation: "not-activated";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "blocked";
      reason:
        | "invalid-input"
        | "trusted-bootstrap-unavailable"
        | "trusted-promotion-blocked"
        | "trusted-promotion-envelope-invalid"
        | "trusted-bootstrap-changed"
        | "claim-not-in-reviewed-bundle"
        | "graph-projection-blocked";
      productionActivation: "not-activated";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;


const TRUSTED_NARRATIVE_GRAPH_PREVIEWS = new WeakSet<object>();

/** True only for a preview object emitted after the complete trusted-host gate. */
export function isHoidTrustedNarrativeKnowledgeGraphPreview(
  value: unknown,
): value is Extract<HoidTrustedNarrativeKnowledgeGraphPreviewResult, { status: "review-authorized-preview" }> {
  try {
    return value !== null &&
      typeof value === "object" &&
      TRUSTED_NARRATIVE_GRAPH_PREVIEWS.has(value as object);
  } catch {
    return false;
  }
}

/**
 * Build a reviewer-only graph preview. The trusted host independently checks
 * the complete bundle quorum, signed packet receipts, protected GitHub review,
 * live progress and monotonic trust-registry floor before exact-unit claim
 * signatures are projected. A second bootstrap read prevents a root/config
 * rotation during composition. This API never activates production.
 */
export async function createHoidTrustedNarrativeKnowledgeGraphPreview(
  input: unknown,
): Promise<HoidTrustedNarrativeKnowledgeGraphPreviewResult> {
  try {
    const config = exactRecord(input, INPUT_KEYS);
    if (!config || !(config.coordinator instanceof HoidUnitProgressCoordinator)) {
      return Object.freeze({
        status: "blocked",
        reason: "invalid-input",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    const promotion = canonicalPromotionInput(config.promotionInput);
    const signedPackages = denseArray(config.signedPackages, 1, MAX_PACKAGES);
    if (!promotion || !signedPackages) {
      return Object.freeze({
        status: "blocked",
        reason: "invalid-input",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const packetReferences = promotion.plan.packets;
    if (!validateHoidNarrativeGraphPackageCoverage(signedPackages, packetReferences, promotion.sourceClaims)) {
      return Object.freeze({
        status: "blocked",
        reason: "claim-not-in-reviewed-bundle",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const bootstrapBefore = await loadHoidTrustedHostBootstrap(
      promotion.input.bootstrapPort,
      promotion.repositoryFullName,
      promotion.now,
    );
    if (bootstrapBefore.status !== "ready") {
      return Object.freeze({
        status: "blocked",
        reason: "trusted-bootstrap-unavailable",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const authorization = await authorizeHoidTrustedHostSignedEditorialBundlePromotion(promotion.input);
    const envelopeValidation = validateHoidNarrativeGraphPromotionEnvelope(
      authorization,
      promotion.plan,
      promotion.request,
    );
    if (envelopeValidation.status !== "valid") {
      return Object.freeze({
        status: "blocked",
        reason: "trusted-promotion-blocked",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const bootstrapAfter = await loadHoidTrustedHostBootstrap(
      promotion.input.bootstrapPort,
      promotion.repositoryFullName,
      promotion.now,
    );
    if (
      bootstrapAfter.status !== "ready" ||
      bootstrapAfter.configurationFingerprint !== bootstrapBefore.configurationFingerprint ||
      bootstrapAfter.configurationFingerprint !== stringField(authorization, "bootstrapFingerprint")
    ) {
      return Object.freeze({
        status: "blocked",
        reason: "trusted-bootstrap-changed",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const context = Object.freeze({
      schemaVersion: 1 as const,
      repositoryFullName: promotion.repositoryFullName,
      pullRequestNumber: promotion.request.pullRequestNumber,
      baseRef: promotion.request.expectedBaseRef,
      baseSha: promotion.request.expectedBaseSha,
      headRef: promotion.request.expectedHeadRef,
      headSha: promotion.request.expectedHeadSha,
      promotionManifestPath: promotion.request.promotionManifestPath,
      promotionPlanFingerprint: promotion.plan.fingerprint,
      reviewBundleFingerprint: promotion.plan.reviewBundleFingerprint,
    });
    const trustRegistry = ownValue(promotion.input, "trustRegistry");
    const verifier = ownValue(promotion.input, "verifier");
    const graph = await createHoidNarrativeKnowledgeGraphProjection({
      coordinator: config.coordinator,
      signedPackages: signedPackages as readonly HoidSignedExactUnitClaimPackage[],
      context,
      trustRegistry,
      rootKey: bootstrapAfter.configuration.rootKey,
      verifier,
      now: promotion.now,
      minimumRegistryRevision: envelopeValidation.envelope.minimumRegistryRevision,
    });

    if (graph.status === "withheld") {
      return Object.freeze({
        status: "withheld",
        reason: graph.reason,
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    if (graph.status !== "ready") {
      return Object.freeze({
        status: "blocked",
        reason: "graph-projection-blocked",
        productionActivation: "not-activated",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const trustedPreview = Object.freeze({
      status: "review-authorized-preview" as const,
      projection: graph.projection,
      envelope: envelopeValidation.envelope,
      productionActivation: "not-activated" as const,
      promotionAllowed: false as const,
      productionWritePerformed: false as const,
    });
    TRUSTED_NARRATIVE_GRAPH_PREVIEWS.add(trustedPreview);
    return trustedPreview;
  } catch {
    return Object.freeze({
      status: "blocked",
      reason: "graph-projection-blocked",
      productionActivation: "not-activated",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
}
