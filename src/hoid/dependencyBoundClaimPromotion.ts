import {
  verifyHoidEditorialClaimDependencyReviewAuthorization,
  type HoidEditorialClaimDependencyReviewAuthorizationResult,
} from "./editorialClaimDependencyAuthorization";
import {
  createHoidTrustedHostClaimPromotionAdapter,
  type HoidEditorialSourceDocumentAccessPort,
  type HoidTrustedHostClaimPromotionResult,
} from "./editorialClaimPromotionPreflight";
import {
  loadHoidTrustedHostBootstrap,
  verifyHoidTrustedHostRevisionStore,
} from "./trustedHostBootstrap";
import { authorizeHoidTrustedHostSignedEditorialBundlePromotion, type HoidTrustedHostPromotionInput } from "./trustedHostPromotionAuthority";

const INPUT_KEYS = Object.freeze([
  "trustedHostInput",
  "reviewKit",
  "claimBindings",
  "dependencyManifest",
  "dependencyReviewManifest",
  "dependencyReceiptBatch",
  "dependencySignatures",
  "sourceAccessPort",
] as const);
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;

export const HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS = 15_000;

export type HoidDependencyBoundClaimPromotionResult =
  | Readonly<{
      status: "ready-for-maintainer-commit";
      reviewKitFingerprint: string;
      promotionPlanFingerprint: string;
      dependencyGraphFingerprint: string;
      dependencyReviewManifestFingerprint: string;
      dependencyRegistryRevision: number;
      verifiedDependencyPacketCount: number;
      sourceDocumentsVerified: number;
      atomicClaimCount: number;
      bundleReviewReviewerCount: number;
      trustedHostBootstrapFingerprint: string;
      dependencyReviewAuthorized: true;
      editorialQuorumVerified: true;
      protectedReviewVerified: true;
      liveProgressRevalidated: true;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "blocked";
      reason:
        | "trusted-host-bootstrap-blocked"
        | "trust-registry-revision-blocked"
        | "dependency-review-not-authorized"
        | "dependency-authorization-timeout"
        | "trusted-host-promotion-blocked"
        | "trusted-host-context-changed";
      dependencyStatus?: "blocked";
      claimPromotionReason?: string;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-input"
        | "dependency-authorization-invalid";
      dependencyStatus?: "invalid";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

function exactRecord(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (
      ownKeys.length !== keys.length ||
      ownKeys.some(key => typeof key !== "string" || !keys.includes(key))
    ) return null;
    const output = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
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

function ownDataValue(value: unknown, key: string): unknown {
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

function ownDataString(value: unknown, key: string): string | null {
  const result = ownDataValue(value, key);
  return typeof result === "string" ? result : null;
}


type DependencyAuthorizationOutcome =
  | Readonly<{ status: "value"; value: HoidEditorialClaimDependencyReviewAuthorizationResult }>
  | Readonly<{ status: "timeout" }>
  | Readonly<{ status: "unavailable" }>;

/**
 * Bound the dependency-signature stage. A timeout never advances to source
 * inspection or the trusted-host promotion adapter. The verifier port has no
 * cancellation contract yet, so a timed-out implementation may finish its
 * own read-only verification work in the background; its result is discarded.
 */
async function verifyDependencyAuthorizationWithTimeout(
  input: unknown,
): Promise<DependencyAuthorizationOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = Promise.resolve()
    .then(() => verifyHoidEditorialClaimDependencyReviewAuthorization(input))
    .then<DependencyAuthorizationOutcome, DependencyAuthorizationOutcome>(
      value => Object.freeze({ status: "value", value }),
      () => Object.freeze({ status: "unavailable" }),
    );
  const timeout = new Promise<DependencyAuthorizationOutcome>(resolve => {
    timer = setTimeout(
      () => resolve(Object.freeze({ status: "timeout" })),
      HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function blocked(
  reason: Extract<HoidDependencyBoundClaimPromotionResult, { status: "blocked" }>["reason"],
  extras: Partial<Extract<HoidDependencyBoundClaimPromotionResult, { status: "blocked" }>> = {},
): HoidDependencyBoundClaimPromotionResult {
  return Object.freeze({
    status: "blocked",
    reason,
    ...extras,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}

/**
 * Compose the dependency-review overlay with the existing trusted-host claim
 * promotion path. The dependency signatures are checked against the root key
 * pinned by the host bootstrap and the durable minimum registry revision.
 *
 * The existing claim preflight then rechecks source-document digests, exact
 * claim/evidence bindings, whole-bundle quorum, protected GitHub review and
 * authoritative progress before and after the asynchronous review fetch.
 *
 * A successful result is only readiness for a maintainer commit. This
 * function never writes the production editorial registry or merges a PR.
 */
export async function authorizeHoidDependencyBoundClaimPromotion(
  input: unknown,
): Promise<HoidDependencyBoundClaimPromotionResult> {
  const raw = exactRecord(input, INPUT_KEYS);
  if (!raw) {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-input",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const trustedHostInput = raw.trustedHostInput;
  const expectedRepositoryFullName = ownDataString(
    trustedHostInput,
    "expectedRepositoryFullName",
  );
  const now = ownDataValue(trustedHostInput, "now");
  const bootstrapPort = ownDataValue(trustedHostInput, "bootstrapPort");
  const revisionStore = ownDataValue(trustedHostInput, "revisionStore");
  const trustRegistry = ownDataValue(trustedHostInput, "trustRegistry");
  const verifier = ownDataValue(trustedHostInput, "verifier");

  if (
    !expectedRepositoryFullName ||
    !REPOSITORY_PATTERN.test(expectedRepositoryFullName) ||
    typeof now !== "string" ||
    bootstrapPort === undefined ||
    revisionStore === undefined ||
    trustRegistry === undefined ||
    verifier === undefined
  ) {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-input",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const bootstrap = await loadHoidTrustedHostBootstrap(
    bootstrapPort,
    expectedRepositoryFullName,
    now,
  );
  if (bootstrap.status !== "ready") {
    return blocked("trusted-host-bootstrap-blocked");
  }

  const revisionCheck = await verifyHoidTrustedHostRevisionStore(
    bootstrap.configuration,
    revisionStore as HoidTrustedHostPromotionInput["revisionStore"],
    expectedRepositoryFullName,
    now,
  );
  if (revisionCheck.status !== "ready") {
    return blocked("trust-registry-revision-blocked");
  }

  const dependencyOutcome = await verifyDependencyAuthorizationWithTimeout({
    reviewKit: raw.reviewKit,
    dependencyManifest: raw.dependencyManifest,
    dependencyReviewManifest: raw.dependencyReviewManifest,
    receiptBatch: raw.dependencyReceiptBatch,
    signatures: raw.dependencySignatures,
    registry: trustRegistry,
    rootKey: bootstrap.configuration.rootKey,
    verifier,
    now,
    minimumRegistryRevision: revisionCheck.persistedMinimumRevision,
  });

  if (dependencyOutcome.status === "timeout") {
    return blocked("dependency-authorization-timeout", {
      dependencyStatus: "blocked",
    });
  }
  if (dependencyOutcome.status === "unavailable") {
    return Object.freeze({
      status: "invalid",
      reason: "dependency-authorization-invalid",
      dependencyStatus: "invalid",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const dependencyAuthorization = dependencyOutcome.value;
  if (dependencyAuthorization.status === "invalid") {
    return Object.freeze({
      status: "invalid",
      reason: "dependency-authorization-invalid",
      dependencyStatus: "invalid",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (dependencyAuthorization.status !== "verified") {
    return blocked("dependency-review-not-authorized", {
      dependencyStatus: "blocked",
    });
  }

  const claimPromotionAdapter = createHoidTrustedHostClaimPromotionAdapter(
    raw.sourceAccessPort as HoidEditorialSourceDocumentAccessPort,
    authorizeHoidTrustedHostSignedEditorialBundlePromotion,
  );
  let claimPromotion: HoidTrustedHostClaimPromotionResult;
  try {
    claimPromotion = await claimPromotionAdapter.authorize({
      trustedHostInput,
      reviewKit: raw.reviewKit,
      claimBindings: raw.claimBindings,
    });
  } catch {
    return blocked("trusted-host-promotion-blocked");
  }

  if (claimPromotion.status !== "ready-for-maintainer-commit") {
    return blocked("trusted-host-promotion-blocked", {
      claimPromotionReason: claimPromotion.reason,
    });
  }

  const trustedHost = claimPromotion.authorization;
  if (
    trustedHost.bootstrapFingerprint !== bootstrap.configurationFingerprint ||
    trustedHost.persistedMinimumRegistryRevision !== dependencyAuthorization.registryRevision ||
    claimPromotion.parityAudit.reviewKitFingerprint !== dependencyAuthorization.reviewKitFingerprint
  ) {
    return blocked("trusted-host-context-changed");
  }

  return Object.freeze({
    status: "ready-for-maintainer-commit",
    reviewKitFingerprint: dependencyAuthorization.reviewKitFingerprint,
    promotionPlanFingerprint: claimPromotion.parityAudit.promotionPlanFingerprint,
    dependencyGraphFingerprint: dependencyAuthorization.dependencyGraphFingerprint,
    dependencyReviewManifestFingerprint: dependencyAuthorization.dependencyReviewManifestFingerprint,
    dependencyRegistryRevision: dependencyAuthorization.registryRevision,
    verifiedDependencyPacketCount: dependencyAuthorization.verifiedPacketCount,
    sourceDocumentsVerified: claimPromotion.parityAudit.sourceDocumentsVerified,
    atomicClaimCount: claimPromotion.parityAudit.atomicClaimCount,
    bundleReviewReviewerCount: trustedHost.bundleReviewQuorum.verifiedReviewerCount,
    trustedHostBootstrapFingerprint: trustedHost.bootstrapFingerprint,
    dependencyReviewAuthorized: true,
    editorialQuorumVerified: true,
    protectedReviewVerified: true,
    liveProgressRevalidated: true,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}
