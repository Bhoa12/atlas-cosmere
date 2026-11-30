import { validateHoidEditorialDraft, type HoidEditorialDraft } from "./editorialDrafts";

/**
 * Versioned, provider-neutral two-person review protocol.
 *
 * This module evaluates signed review attestations only. It never mutates a
 * draft, promotes knowledge, writes a trust store, or authorizes reader access.
 * Cryptographic verification and reviewer-directory resolution belong to the
 * host-supplied trust port.
 */
export const HOID_EDITORIAL_REVIEW_POLICY_ID = "hoid-editorial-review-v2" as const;
export const HOID_EDITORIAL_REVIEW_QUORUM = 2 as const;

const MAX_ATTESTATIONS = 16;
const MAX_ATTESTATION_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const HEX_SHA256 = /^[a-f0-9]{64}$/u;
const IDENTIFIER = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const KEY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const PRINCIPAL_ID = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/u;

export type HoidEditorialReviewDecision = "approve" | "reject";

export type HoidEditorialReviewAttestation = Readonly<{
  schemaVersion: 2;
  policyId: typeof HOID_EDITORIAL_REVIEW_POLICY_ID;
  attestationId: string;
  reviewRoundId: string;
  draftId: string;
  summarySha256: string;
  sourceIntegrity: Readonly<{
    editionId: string;
    navigationSha256: string;
    documentSha256: string;
  }>;
  reviewerKeyId: string;
  decision: HoidEditorialReviewDecision;
  issuedAt: number;
  expiresAt: number;
  /** Opaque base64url signature; the trust port defines the cryptographic backend. */
  signature: string;
}>;

export type HoidEditorialVerifiedReviewer = Readonly<{
  /** Resolved by the trusted reviewer directory, never copied from the attestation. */
  principalId: string;
  /** Organization/independence domain resolved by trusted policy. */
  independenceDomain: string;
  canApproveEditorial: true;
}>;

export type HoidEditorialReviewReservation = Readonly<{
  draftId: string;
  reviewRoundId: string;
  attestationId: string;
}>;

export interface HoidEditorialReviewTrustPort {
  /**
   * Verify the signature over signingPayload, reject revoked/unknown keys,
   * and resolve reviewer identity and independence from trusted policy data.
   * Return null for an invalid or unauthorized attestation.
   */
  verify(
    attestation: HoidEditorialReviewAttestation,
    context: Readonly<{ reviewRoundId: string; signingPayload: string; signal?: AbortSignal }>,
  ): Promise<HoidEditorialVerifiedReviewer | null>;

  /**
   * Atomically consume every reservation, or consume none. The host adapter
   * must persist this replay ledger and reject any (draftId, reviewRoundId,
   * attestationId) tuple already consumed. This operation is deliberately
   * separate from signature verification so a malformed later attestation
   * cannot leave a partially consumed batch.
   */
  consumeBatch(reservations: readonly HoidEditorialReviewReservation[]): Promise<boolean>;
}

export type HoidEditorialReviewResult =
  | Readonly<{
      status: "approved-for-editorial-promotion";
      draftId: string;
      approvalCount: number;
      independentReviewerCount: number;
      requiredApprovals: 2;
    }>
  | Readonly<{
      status: "pending";
      reason: "quorum-not-reached" | "independent-quorum-not-reached";
      draftId: string;
      approvalCount: number;
      independentReviewerCount: number;
      requiredApprovals: 2;
    }>
  | Readonly<{
      status: "rejected";
      reason: "reviewer-rejected";
      draftId: string;
      approvalCount: number;
      independentReviewerCount: number;
      requiredApprovals: 2;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-draft"
        | "invalid-options"
        | "invalid-attestation-batch"
        | "invalid-attestation"
        | "stale-attestation"
        | "future-attestation"
        | "draft-binding-mismatch"
        | "review-round-mismatch"
        | "replayed-attestation"
        | "duplicate-attestation"
        | "duplicate-reviewer"
        | "author-cannot-review"
        | "untrusted-reviewer";
    }>
  | Readonly<{
      status: "unavailable";
      reason: "trust-port-unavailable" | "trust-port-failed" | "cancelled";
    }>;

type CanonicalRecord = Record<string, unknown>;

function canonicalRecord(value: unknown, expectedKeys: readonly string[]): CanonicalRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== expectedKeys.length) return null;

    const result = Object.create(null) as CanonicalRecord;
    for (const key of keys) {
      if (typeof key !== "string" || !expectedKeys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result[key] = descriptor.value;
    }
    for (const key of expectedKeys) {
      if (!Object.prototype.hasOwnProperty.call(result, key)) return null;
    }
    return result;
  } catch {
    return null;
  }
}

function validString(value: unknown, pattern: RegExp): value is string {
  return typeof value === "string" && value === value.trim() && pattern.test(value);
}

function canonicalAttestation(value: unknown): HoidEditorialReviewAttestation | null {
  const raw = canonicalRecord(value, [
    "schemaVersion",
    "policyId",
    "attestationId",
    "reviewRoundId",
    "draftId",
    "summarySha256",
    "sourceIntegrity",
    "reviewerKeyId",
    "decision",
    "issuedAt",
    "expiresAt",
    "signature",
  ]);
  if (!raw) return null;

  const source = canonicalRecord(raw.sourceIntegrity, [
    "editionId",
    "navigationSha256",
    "documentSha256",
  ]);
  if (
    raw.schemaVersion !== 2 ||
    raw.policyId !== HOID_EDITORIAL_REVIEW_POLICY_ID ||
    !validString(raw.attestationId, IDENTIFIER) ||
    raw.attestationId.length > 128 ||
    !validString(raw.reviewRoundId, IDENTIFIER) ||
    raw.reviewRoundId.length > 128 ||
    !validString(raw.draftId, IDENTIFIER) ||
    raw.draftId.length > 128 ||
    typeof raw.summarySha256 !== "string" ||
    !HEX_SHA256.test(raw.summarySha256) ||
    !source ||
    !validString(source.editionId, KEY_ID) ||
    typeof source.navigationSha256 !== "string" ||
    !HEX_SHA256.test(source.navigationSha256) ||
    typeof source.documentSha256 !== "string" ||
    !HEX_SHA256.test(source.documentSha256) ||
    !validString(raw.reviewerKeyId, KEY_ID) ||
    (raw.decision !== "approve" && raw.decision !== "reject") ||
    typeof raw.issuedAt !== "number" ||
    !Number.isSafeInteger(raw.issuedAt) ||
    raw.issuedAt < 1 ||
    typeof raw.expiresAt !== "number" ||
    !Number.isSafeInteger(raw.expiresAt) ||
    raw.expiresAt <= raw.issuedAt ||
    raw.expiresAt - raw.issuedAt > MAX_ATTESTATION_TTL_MS ||
    typeof raw.signature !== "string" ||
    !/^[A-Za-z0-9_-]{32,2048}$/u.test(raw.signature)
  ) return null;

  return Object.freeze({
    schemaVersion: 2,
    policyId: HOID_EDITORIAL_REVIEW_POLICY_ID,
    attestationId: raw.attestationId,
    reviewRoundId: raw.reviewRoundId,
    draftId: raw.draftId,
    summarySha256: raw.summarySha256,
    sourceIntegrity: Object.freeze({
      editionId: source.editionId,
      navigationSha256: source.navigationSha256,
      documentSha256: source.documentSha256,
    }),
    reviewerKeyId: raw.reviewerKeyId,
    decision: raw.decision,
    issuedAt: raw.issuedAt,
    expiresAt: raw.expiresAt,
    signature: raw.signature,
  });
}

/**
 * Stable JSON payload for signature verification. Property order is fixed;
 * signature itself is deliberately excluded from the signed payload.
 */
export function canonicalHoidEditorialReviewSigningPayload(value: unknown): string | null {
  const attestation = canonicalAttestation(value);
  if (!attestation) return null;
  return JSON.stringify({
    schemaVersion: attestation.schemaVersion,
    policyId: attestation.policyId,
    attestationId: attestation.attestationId,
    reviewRoundId: attestation.reviewRoundId,
    draftId: attestation.draftId,
    summarySha256: attestation.summarySha256,
    sourceIntegrity: {
      editionId: attestation.sourceIntegrity.editionId,
      navigationSha256: attestation.sourceIntegrity.navigationSha256,
      documentSha256: attestation.sourceIntegrity.documentSha256,
    },
    reviewerKeyId: attestation.reviewerKeyId,
    decision: attestation.decision,
    issuedAt: attestation.issuedAt,
    expiresAt: attestation.expiresAt,
  });
}

function canonicalBatch(value: unknown): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length > MAX_ATTESTATIONS) return null;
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
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function invalid(reason: Extract<HoidEditorialReviewResult, { status: "invalid" }>["reason"]): HoidEditorialReviewResult {
  return Object.freeze({ status: "invalid", reason });
}

/**
 * Evaluate a review packet against one exact staged draft.
 *
 * A successful result means only that the review quorum is satisfied. It is
 * not a production approval receipt and cannot be passed to EvidenceRuntime.
 * Promotion still requires a separate, explicit host-controlled operation.
 */
export async function evaluateHoidEditorialReviewQuorum(
  draftInput: unknown,
  attestationsInput: unknown,
  trustPort: HoidEditorialReviewTrustPort | null,
  options: Readonly<{
    now: number;
    draftAuthorPrincipalId: string;
    reviewRoundId: string;
    signal?: AbortSignal;
  }>,
): Promise<HoidEditorialReviewResult> {
  const draftValidation = validateHoidEditorialDraft(draftInput);
  if (draftValidation.status !== "valid") return invalid("invalid-draft");
  const draft: HoidEditorialDraft = draftValidation.draft;

  if (
    !options ||
    typeof options.now !== "number" ||
    !Number.isSafeInteger(options.now) ||
    options.now < 1 ||
    !validString(options.draftAuthorPrincipalId, PRINCIPAL_ID) ||
    !validString(options.reviewRoundId, IDENTIFIER) ||
    options.reviewRoundId.length > 128
  ) return invalid("invalid-options");

  if (options.signal?.aborted) return Object.freeze({ status: "unavailable", reason: "cancelled" });

  const attestations = canonicalBatch(attestationsInput);
  if (!attestations) return invalid("invalid-attestation-batch");

  const attestationIds = new Set<string>();
  const keyIds = new Set<string>();
  const canonical: HoidEditorialReviewAttestation[] = [];
  for (const value of attestations) {
    const attestation = canonicalAttestation(value);
    if (!attestation) return invalid("invalid-attestation");
    if (attestationIds.has(attestation.attestationId) || keyIds.has(attestation.reviewerKeyId)) {
      return invalid("duplicate-attestation");
    }
    attestationIds.add(attestation.attestationId);
    keyIds.add(attestation.reviewerKeyId);
    if (attestation.reviewRoundId !== options.reviewRoundId) return invalid("review-round-mismatch");
    if (
      attestation.draftId !== draft.id ||
      attestation.summarySha256 !== draft.summaryIntegrity.sha256 ||
      attestation.sourceIntegrity.editionId !== draft.sourceIntegrity.editionId ||
      attestation.sourceIntegrity.navigationSha256 !== draft.sourceIntegrity.navigationSha256 ||
      attestation.sourceIntegrity.documentSha256 !== draft.sourceIntegrity.documentSha256
    ) return invalid("draft-binding-mismatch");
    if (attestation.issuedAt > options.now) return invalid("future-attestation");
    if (attestation.expiresAt <= options.now) return invalid("stale-attestation");
    canonical.push(attestation);
  }

  if (canonical.length === 0) {
    return Object.freeze({
      status: "pending",
      reason: "quorum-not-reached",
      draftId: draft.id,
      approvalCount: 0,
      independentReviewerCount: 0,
      requiredApprovals: HOID_EDITORIAL_REVIEW_QUORUM,
    });
  }
  if (
    !trustPort ||
    typeof trustPort.verify !== "function" ||
    typeof trustPort.consumeBatch !== "function"
  ) {
    return Object.freeze({ status: "unavailable", reason: "trust-port-unavailable" });
  }

  const reviewers = new Set<string>();
  const verifiedIdentities: HoidEditorialVerifiedReviewer[] = [];
  let approvalCount = 0;
  let rejectionCount = 0;

  for (const attestation of canonical) {
    if (options.signal?.aborted) return Object.freeze({ status: "unavailable", reason: "cancelled" });
    const signingPayload = canonicalHoidEditorialReviewSigningPayload(attestation);
    if (!signingPayload) return invalid("invalid-attestation");

    let identity: HoidEditorialVerifiedReviewer | null;
    try {
      identity = await trustPort.verify(
        attestation,
        Object.freeze({
          reviewRoundId: options.reviewRoundId,
          signingPayload,
          ...(options.signal ? { signal: options.signal } : {}),
        }),
      );
    } catch {
      return Object.freeze({ status: "unavailable", reason: "trust-port-failed" });
    }
    if (options.signal?.aborted) return Object.freeze({ status: "unavailable", reason: "cancelled" });

    const verified = canonicalRecord(identity, [
      "principalId",
      "independenceDomain",
      "canApproveEditorial",
    ]);
    if (
      !verified ||
      !validString(verified.principalId, PRINCIPAL_ID) ||
      !validString(verified.independenceDomain, PRINCIPAL_ID) ||
      verified.canApproveEditorial !== true
    ) return invalid("untrusted-reviewer");

    const principalId = verified.principalId;
    if (principalId === options.draftAuthorPrincipalId) return invalid("author-cannot-review");
    if (reviewers.has(principalId)) return invalid("duplicate-reviewer");
    reviewers.add(principalId);
    verifiedIdentities.push(Object.freeze({
      principalId,
      independenceDomain: verified.independenceDomain,
      canApproveEditorial: true,
    }));

    if (attestation.decision === "approve") approvalCount += 1;
    else rejectionCount += 1;
  }

  // Count independent approval domains, not merely distinct keys or names.
  const approvalDomains = new Set<string>();
  for (let index = 0; index < canonical.length; index += 1) {
    if (canonical[index].decision === "approve") {
      approvalDomains.add(verifiedIdentities[index].independenceDomain);
    }
  }
  const independentReviewerCount = approvalDomains.size;
  const summary = {
    draftId: draft.id,
    approvalCount,
    independentReviewerCount,
    requiredApprovals: HOID_EDITORIAL_REVIEW_QUORUM,
  } as const;

  // Pending packets remain reusable while the host collects the remaining
  // independent reviews. Consume only a terminal rejection or a complete
  // quorum, and reserve the whole packet atomically before returning it.
  const terminalDecision =
    rejectionCount > 0 ||
    (approvalCount >= HOID_EDITORIAL_REVIEW_QUORUM &&
      independentReviewerCount >= HOID_EDITORIAL_REVIEW_QUORUM);
  if (terminalDecision) {
    try {
      const reservations = Object.freeze(canonical.map((attestation) => Object.freeze({
        draftId: draft.id,
        reviewRoundId: options.reviewRoundId,
        attestationId: attestation.attestationId,
      })));
      const consumed = await trustPort.consumeBatch(reservations);
      if (consumed !== true) return invalid("replayed-attestation");
    } catch {
      return Object.freeze({ status: "unavailable", reason: "trust-port-failed" });
    }
  }

  // A verified rejection is a veto, even if other reviewers approve.
  if (rejectionCount > 0) {
    return Object.freeze({ status: "rejected", reason: "reviewer-rejected", ...summary });
  }
  if (approvalCount < HOID_EDITORIAL_REVIEW_QUORUM) {
    return Object.freeze({ status: "pending", reason: "quorum-not-reached", ...summary });
  }
  if (independentReviewerCount < HOID_EDITORIAL_REVIEW_QUORUM) {
    return Object.freeze({ status: "pending", reason: "independent-quorum-not-reached", ...summary });
  }
  return Object.freeze({ status: "approved-for-editorial-promotion", ...summary });
}
