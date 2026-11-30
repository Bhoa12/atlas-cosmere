import {
  getHoidEvidenceBalanceReviewSigningMetadata,
  type HoidEvidenceBalanceReviewResult,
} from "./epistemicEvidenceBalanceReview";
import {
  verifyHoidReviewerBoundPayloadSignatures,
  type HoidEd25519VerificationPort,
  type HoidReviewerTrustRegistry,
  type HoidReviewerTrustRootKey,
  type HoidReviewerBoundPayloadSignatureBatchVerification,
} from "./editorialReviewSignatures";
import { sha256Hex } from "./sha256";

export type HoidEvidenceBalanceReviewSignatureContext = Readonly<{
  schemaVersion: 1;
  repositoryFullName: string;
  pullRequestNumber: number;
  baseRef: string;
  baseSha: string;
  headRef: string;
  headSha: string;
}>;

export type HoidEvidenceBalanceReviewSignatureEnvelope = Readonly<{
  schemaVersion: 1;
  algorithm: "Ed25519";
  reviewerId: string;
  keyId: string;
  signatureHex: string;
}>;

type CanonicalContext = HoidEvidenceBalanceReviewSignatureContext;
type CanonicalSignature = HoidEvidenceBalanceReviewSignatureEnvelope;
type TrustFailureReason = Extract<
  HoidReviewerBoundPayloadSignatureBatchVerification,
  { status: "invalid" }
>["reason"];

export type HoidAuthenticatedEvidenceBalanceReviewVerification =
  | Readonly<{
      status: "verified";
      registryRevision: number;
      verifiedReviewerCount: 2;
      independentReviewerCount: 2;
      assessmentDigest: string;
      contextFingerprint: string;
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "review-not-signable"
        | "invalid-context"
        | "invalid-signatures"
        | "reviewer-set-mismatch"
        | "independent-reviewer-quorum-not-reached"
        | TrustFailureReason;
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "aborted";
      reason: "verification-aborted";
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>;

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,126}$/u;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const COMMIT_PATTERN = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/u;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;
const REF_PATTERN = /^(?!.*\.\.)(?!.*\/\/)(?!.*\/$)(?!.*\.$)[A-Za-z0-9_./-]{1,255}$/u;
const CONTEXT_KEYS = new Set([
  "schemaVersion",
  "repositoryFullName",
  "pullRequestNumber",
  "baseRef",
  "baseSha",
  "headRef",
  "headSha",
]);
const SIGNATURE_KEYS = new Set([
  "schemaVersion",
  "algorithm",
  "reviewerId",
  "keyId",
  "signatureHex",
]);
const AUTHENTICATED_RESULTS = new WeakSet<object>();

function exactRecord(value: unknown, allowed: ReadonlySet<string>): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== allowed.size || keys.some(key => typeof key !== "string" || !allowed.has(key))) {
      return null;
    }
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of allowed) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, expectedLength: number): readonly unknown[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length !== expectedLength ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) {
        return null;
      }
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalContext(value: unknown): CanonicalContext | null {
  const raw = exactRecord(value, CONTEXT_KEYS);
  if (
    !raw ||
    raw.schemaVersion !== 1 ||
    typeof raw.repositoryFullName !== "string" ||
    !REPOSITORY_PATTERN.test(raw.repositoryFullName) ||
    !Number.isSafeInteger(raw.pullRequestNumber) ||
    (raw.pullRequestNumber as number) < 1 ||
    typeof raw.baseRef !== "string" ||
    !REF_PATTERN.test(raw.baseRef) ||
    typeof raw.headRef !== "string" ||
    !REF_PATTERN.test(raw.headRef) ||
    raw.baseRef === raw.headRef ||
    typeof raw.baseSha !== "string" ||
    !COMMIT_PATTERN.test(raw.baseSha) ||
    typeof raw.headSha !== "string" ||
    !COMMIT_PATTERN.test(raw.headSha) ||
    raw.baseSha === raw.headSha
  ) return null;

  return Object.freeze({
    schemaVersion: 1,
    repositoryFullName: raw.repositoryFullName,
    pullRequestNumber: raw.pullRequestNumber as number,
    baseRef: raw.baseRef,
    baseSha: raw.baseSha,
    headRef: raw.headRef,
    headSha: raw.headSha,
  });
}

function canonicalSignature(value: unknown): CanonicalSignature | null {
  const raw = exactRecord(value, SIGNATURE_KEYS);
  if (
    !raw ||
    raw.schemaVersion !== 1 ||
    raw.algorithm !== "Ed25519" ||
    typeof raw.reviewerId !== "string" ||
    !ID_PATTERN.test(raw.reviewerId) ||
    typeof raw.keyId !== "string" ||
    !ID_PATTERN.test(raw.keyId) ||
    typeof raw.signatureHex !== "string" ||
    !/^[a-f0-9]{128}$/u.test(raw.signatureHex)
  ) return null;
  return Object.freeze({
    schemaVersion: 1,
    algorithm: "Ed25519",
    reviewerId: raw.reviewerId,
    keyId: raw.keyId,
    signatureHex: raw.signatureHex,
  });
}

function signingMessage(
  metadata: NonNullable<ReturnType<typeof getHoidEvidenceBalanceReviewSigningMetadata>>,
  context: CanonicalContext,
  reviewerId: string,
  keyId: string,
): string | null {
  const reviewer = metadata.reviewers.find(candidate => candidate.reviewerId === reviewerId);
  if (!reviewer) return null;
  return JSON.stringify([
    "hoid-epistemic-evidence-balance-review-ed25519-v1",
    context.schemaVersion,
    context.repositoryFullName,
    context.pullRequestNumber,
    context.baseRef,
    context.baseSha,
    context.headRef,
    context.headSha,
    metadata.assessmentDigest,
    metadata.claimSha256,
    metadata.evidenceSha256,
    reviewer.reviewerId,
    reviewer.reviewedAt,
    keyId,
  ]);
}

/**
 * Builds the exact domain-separated message an authenticated reviewer must
 * sign. Only an in-memory result produced by the evidence-balance reviewer
 * can be used; JSON-restored or structurally copied results are not signable.
 */
export function buildHoidEvidenceBalanceReviewSigningMessage(
  reviewResult: HoidEvidenceBalanceReviewResult,
  contextInput: unknown,
  reviewerIdInput: unknown,
  keyIdInput: unknown,
): string | null {
  const metadata = getHoidEvidenceBalanceReviewSigningMetadata(reviewResult);
  const context = canonicalContext(contextInput);
  if (
    !metadata ||
    !context ||
    typeof reviewerIdInput !== "string" ||
    !ID_PATTERN.test(reviewerIdInput) ||
    typeof keyIdInput !== "string" ||
    !ID_PATTERN.test(keyIdInput)
  ) return null;
  return signingMessage(metadata, context, reviewerIdInput, keyIdInput);
}

function invalid(
  reason: Extract<HoidAuthenticatedEvidenceBalanceReviewVerification, { status: "invalid" }>["reason"],
): HoidAuthenticatedEvidenceBalanceReviewVerification {
  return Object.freeze({
    status: "invalid",
    reason,
    providerEgress: "none",
    authorizationEffect: "none",
    spoilerUnlockEffect: "none",
    productionAuthority: "none",
  });
}

/**
 * Authenticates both editorial reviewers against the existing root-signed,
 * repository-scoped Ed25519 trust registry. The signature binds the exact
 * assessment digest, both claim/evidence digests, reviewer timestamp, PR,
 * base/head refs and SHAs, and the reviewer's key ID.
 *
 * A verified receipt authenticates the assessment only. It does not promote
 * a claim, authorize an answer, unlock spoilers, or write production data.
 */
export async function verifyHoidEvidenceBalanceReviewSignatures(
  reviewResult: HoidEvidenceBalanceReviewResult,
  contextInput: unknown,
  signaturesInput: unknown,
  registryInput: HoidReviewerTrustRegistry,
  rootKeyInput: HoidReviewerTrustRootKey,
  verifierInput: HoidEd25519VerificationPort,
  nowInput: unknown,
  minimumRegistryRevisionInput: unknown,
  signal?: AbortSignal,
): Promise<HoidAuthenticatedEvidenceBalanceReviewVerification> {
  if (signal?.aborted) {
    return Object.freeze({
      status: "aborted",
      reason: "verification-aborted",
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  }

  const metadata = getHoidEvidenceBalanceReviewSigningMetadata(reviewResult);
  if (!metadata) return invalid("review-not-signable");
  const context = canonicalContext(contextInput);
  if (!context) return invalid("invalid-context");

  const rawSignatures = denseArray(signaturesInput, 2);
  if (!rawSignatures) return invalid("invalid-signatures");
  const signatures: CanonicalSignature[] = [];
  for (const raw of rawSignatures) {
    const signature = canonicalSignature(raw);
    if (!signature) return invalid("invalid-signatures");
    signatures.push(signature);
  }

  const expectedReviewerIds = metadata.reviewers.map(item => item.reviewerId).sort((left, right) => left.localeCompare(right));
  const actualReviewerIds = signatures.map(item => item.reviewerId).sort((left, right) => left.localeCompare(right));
  const keyIds = signatures.map(item => item.keyId);
  if (
    new Set(actualReviewerIds).size !== 2 ||
    new Set(keyIds).size !== 2 ||
    JSON.stringify(expectedReviewerIds) !== JSON.stringify(actualReviewerIds)
  ) return invalid("reviewer-set-mismatch");

  const orderedSignatures = [...signatures].sort((left, right) =>
    left.reviewerId.localeCompare(right.reviewerId),
  );
  const requests: Array<{
    repositoryFullName: string;
    reviewerId: string;
    reviewedAt: string;
    keyId: string;
    message: string;
    signatureHex: string;
  }> = [];
  const messages: string[] = [];
  for (const signature of orderedSignatures) {
    const message = signingMessage(metadata, context, signature.reviewerId, signature.keyId);
    if (!message) return invalid("reviewer-set-mismatch");
    const reviewer = metadata.reviewers.find(item => item.reviewerId === signature.reviewerId);
    if (!reviewer) return invalid("reviewer-set-mismatch");
    messages.push(message);
    requests.push(Object.freeze({
      repositoryFullName: context.repositoryFullName,
      reviewerId: signature.reviewerId,
      reviewedAt: reviewer.reviewedAt,
      keyId: signature.keyId,
      message,
      signatureHex: signature.signatureHex,
    }));
  }

  let verification: HoidReviewerBoundPayloadSignatureBatchVerification;
  try {
    verification = await verifyHoidReviewerBoundPayloadSignatures(
      Object.freeze(requests),
      registryInput,
      rootKeyInput,
      verifierInput,
      nowInput,
      minimumRegistryRevisionInput,
      signal,
    );
  } catch {
    return invalid("cryptographic-verification-failed");
  }
  if (verification.status === "aborted") {
    return Object.freeze({
      status: "aborted",
      reason: "verification-aborted",
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  }
  if (verification.status === "invalid") return invalid(verification.reason);
  if (verification.verifiedCount !== 2) return invalid("invalid-signatures");
  const independentReviewerCount = new Set(
    verification.verifiedReviewers.map(item => item.independenceDomain),
  ).size;
  if (independentReviewerCount !== 2) return invalid("independent-reviewer-quorum-not-reached");

  const result = Object.freeze({
    status: "verified" as const,
    registryRevision: verification.registryRevision,
    verifiedReviewerCount: 2 as const,
    independentReviewerCount: 2 as const,
    assessmentDigest: metadata.assessmentDigest,
    contextFingerprint: sha256Hex(JSON.stringify([
      context.repositoryFullName,
      context.pullRequestNumber,
      context.baseRef,
      context.baseSha,
      context.headRef,
      context.headSha,
      metadata.assessmentDigest,
      messages,
    ])),
    providerEgress: "none" as const,
    authorizationEffect: "none" as const,
    spoilerUnlockEffect: "none" as const,
    productionAuthority: "none" as const,
  });
  AUTHENTICATED_RESULTS.add(result);
  return result;
}

/** Runtime identity check; serialized or copied verification results fail. */
export function isHoidAuthenticatedEvidenceBalanceReview(
  value: unknown,
): value is Extract<HoidAuthenticatedEvidenceBalanceReviewVerification, { status: "verified" }> {
  return value !== null &&
    typeof value === "object" &&
    AUTHENTICATED_RESULTS.has(value);
}
