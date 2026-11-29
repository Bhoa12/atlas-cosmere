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
        | "dependency-authorization-aborted"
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
  | Readonly<{ status: "aborted" }>
  | Readonly<{ status: "unavailable" }>;

function signalIsAborted(signal?: AbortSignal): boolean {
  try {
    return signal?.aborted === true;
  } catch {
    return true;
  }
}

/**
 * Bound dependency verification and propagate cooperative cancellation to
 * every Ed25519 verification call. The caller also races the abort signal so
 * it can return promptly when an adapter ignores cancellation.
 */
async function verifyDependencyAuthorizationWithTimeout(
  input: unknown,
  externalSignal?: AbortSignal,
): Promise<DependencyAuthorizationOutcome> {
  if (typeof AbortController !== "function") {
    return Object.freeze({ status: "unavailable" });
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  let externalAbortListener: (() => void) | undefined;
  let internalAbortListener: (() => void) | undefined;

  try {
    if (externalSignal) {
      if (signalIsAborted(externalSignal)) {
        controller.abort();
      } else {
        externalAbortListener = () => controller.abort();
        externalSignal.addEventListener("abort", externalAbortListener, { once: true });
        if (signalIsAborted(externalSignal)) controller.abort();
      }
    }
  } catch {
    return Object.freeze({ status: "unavailable" });
  }

  const work = Promise.resolve()
    .then(() => verifyHoidEditorialClaimDependencyReviewAuthorization(input, controller.signal))
    .then<DependencyAuthorizationOutcome, DependencyAuthorizationOutcome>(
      value => {
        if (timedOut) return Object.freeze({ status: "timeout" });
        if (
          controller.signal.aborted ||
          (value.status === "blocked" && value.reason === "verification-aborted")
        ) return Object.freeze({ status: "aborted" });
        return Object.freeze({ status: "value", value });
      },
      () => controller.signal.aborted
        ? Object.freeze({ status: "aborted" })
        : Object.freeze({ status: "unavailable" }),
    );

  const aborted = new Promise<DependencyAuthorizationOutcome>(resolve => {
    internalAbortListener = () => resolve(
      timedOut
        ? Object.freeze({ status: "timeout" })
        : Object.freeze({ status: "aborted" }),
    );
    if (controller.signal.aborted) internalAbortListener();
    else controller.signal.addEventListener("abort", internalAbortListener, { once: true });
  });

  const timeout = new Promise<DependencyAuthorizationOutcome>(resolve => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      resolve(Object.freeze({ status: "timeout" }));
    }, HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS);
  });

  try {
    return await Promise.race([work, aborted, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (internalAbortListener) {
      controller.signal.removeEventListener("abort", internalAbortListener);
    }
    if (externalSignal && externalAbortListener) {
      try {
        externalSignal.removeEventListener("abort", externalAbortListener);
      } catch {
        // Cancellation cleanup must not replace the authorization result.
      }
    }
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
  signal?: AbortSignal,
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

  if (signalIsAborted(signal)) return blocked("dependency-authorization-aborted");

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
  }, signal);

  if (dependencyOutcome.status === "aborted") {
    return blocked("dependency-authorization-aborted", {
      dependencyStatus: "blocked",
    });
  }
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
  if (signalIsAborted(signal)) {
    return blocked("dependency-authorization-aborted", {
      dependencyStatus: "blocked",
    });
  }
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

  if (signalIsAborted(signal)) return blocked("dependency-authorization-aborted");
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
