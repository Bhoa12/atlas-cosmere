import {
  validateHoidExactApprovedClaimAttestation,
  type HoidExactApprovedClaim,
  type HoidExactEvidenceRecord,
} from "./exactUnitClaimIntegrity";
import type { HoidExactUnitEvidencePolicy } from "./unitEvidenceAuthorizationV2";
import { classifyHoidClaimEpistemicKind, type HoidClaimEpistemicKind } from "./claimEpistemicKind";
import { isHoidCanonicalNarrativeText } from "./canonicalNarrativeText";
import { sha256Hex } from "./sha256";

export type HoidEvidenceBalanceRole = "supports" | "challenges" | "context";

export type HoidEvidenceBalanceEntry = Readonly<{
  evidenceId: string;
  role: HoidEvidenceBalanceRole;
  /** Original editorial rationale; never copied to the reader or a provider. */
  rationale: string;
}>;

export type HoidEvidenceBalanceReviewerSubmission = Readonly<{
  schemaVersion: 1;
  reviewerId: string;
  reviewedAt: string;
  claimSha256: string;
  evidenceSha256: string;
  counterevidenceSearch: "completed" | "not-completed";
  entries: readonly HoidEvidenceBalanceEntry[];
}>;

export type HoidEvidenceBalanceReviewInput = Readonly<{
  claim: HoidExactApprovedClaim;
  evidence: readonly HoidExactEvidenceRecord[];
  policies: readonly HoidExactUnitEvidencePolicy[];
  reviews: readonly HoidEvidenceBalanceReviewerSubmission[];
}>;

type BalanceCounts = Readonly<{
  supports: number;
  challenges: number;
  context: number;
}>;

type ReviewSafetyMetadata = Readonly<{
  reviewerCount: 2;
  evidenceCount: number;
  assessmentDigest: string;
  epistemicKind: HoidClaimEpistemicKind;
  providerEgress: "none";
  authorizationEffect: "none";
  spoilerUnlockEffect: "none";
  productionAuthority: "none";
}>;

export type HoidEvidenceBalanceReviewResult =
  | (ReviewSafetyMetadata & Readonly<{
      status: "consensus";
      counts: BalanceCounts;
      counterevidenceSearchCompleted: true;
      note: string;
    }>)
  | (ReviewSafetyMetadata & Readonly<{
      status: "disputed";
      disputedEvidenceCount: number;
      counterevidenceSearchCompleted: true;
      note: string;
    }>)
  | Readonly<{
      status: "incomplete";
      reason: "counterevidence-search-not-completed";
      reviewerCount: 2;
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-input"
        | "invalid-approved-claim"
        | "invalid-review"
        | "reviewer-not-independent"
        | "evidence-coverage-mismatch";
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>;

/**
 * Private, runtime-only metadata used to bind detached reviewer signatures.
 * It is deliberately absent from the serializable review result.
 */
export type HoidEvidenceBalanceReviewSigningMetadata = Readonly<{
  assessmentDigest: string;
  claimSha256: string;
  evidenceSha256: string;
  reviewers: readonly Readonly<{
    reviewerId: string;
    reviewedAt: string;
  }>[];
}>;

const SIGNING_METADATA = new WeakMap<object, HoidEvidenceBalanceReviewSigningMetadata>();

/**
 * Returns signing metadata only for a result produced by this module in the
 * current runtime. Structural copies and JSON-restored results are rejected.
 */
export function getHoidEvidenceBalanceReviewSigningMetadata(
  value: unknown,
): HoidEvidenceBalanceReviewSigningMetadata | null {
  if (value === null || typeof value !== "object") return null;
  return SIGNING_METADATA.get(value) ?? null;
}

const ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const ROLES = new Set<HoidEvidenceBalanceRole>(["supports", "challenges", "context"]);
const REVIEW_KEYS = new Set([
  "schemaVersion",
  "reviewerId",
  "reviewedAt",
  "claimSha256",
  "evidenceSha256",
  "counterevidenceSearch",
  "entries",
]);
const ENTRY_KEYS = new Set(["evidenceId", "role", "rationale"]);
const MAX_REVIEWS = 2;
const MAX_RATIONALE_LENGTH = 800;

function invalid(
  reason: Extract<HoidEvidenceBalanceReviewResult, { status: "invalid" }>["reason"],
): HoidEvidenceBalanceReviewResult {
  return Object.freeze({
    status: "invalid",
    reason,
    providerEgress: "none",
    authorizationEffect: "none",
    spoilerUnlockEffect: "none",
    productionAuthority: "none",
  });
}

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

function canonicalReview(
  value: unknown,
  evidenceIds: readonly string[],
  claimSha256: string,
  evidenceSha256: string,
  originalReviewerId: string,
  originalReviewedAt: string,
): HoidEvidenceBalanceReviewerSubmission | null {
  const record = exactRecord(value, REVIEW_KEYS);
  if (
    !record ||
    record.schemaVersion !== 1 ||
    typeof record.reviewerId !== "string" ||
    record.reviewerId.length < 1 ||
    record.reviewerId.length > 128 ||
    !ID_PATTERN.test(record.reviewerId) ||
    record.reviewerId === originalReviewerId ||
    typeof record.reviewedAt !== "string" ||
    record.reviewedAt.length !== 24 ||
    typeof record.claimSha256 !== "string" ||
    record.claimSha256 !== claimSha256 ||
    typeof record.evidenceSha256 !== "string" ||
    record.evidenceSha256 !== evidenceSha256 ||
    (record.counterevidenceSearch !== "completed" &&
      record.counterevidenceSearch !== "not-completed")
  ) return null;

  const reviewedAt = Date.parse(record.reviewedAt);
  const originalAt = Date.parse(originalReviewedAt);
  const reviewedDate = new Date(reviewedAt);
  if (
    !Number.isFinite(reviewedAt) ||
    !Number.isFinite(reviewedDate.getTime()) ||
    reviewedDate.toISOString() !== record.reviewedAt ||
    !Number.isFinite(originalAt) ||
    reviewedAt < originalAt
  ) return null;

  const rawEntries = denseArray(record.entries, 1, 16);
  if (!rawEntries || rawEntries.length !== evidenceIds.length) return null;
  const entries: HoidEvidenceBalanceEntry[] = [];
  const seen = new Set<string>();
  for (const rawEntry of rawEntries) {
    const entry = exactRecord(rawEntry, ENTRY_KEYS);
    if (
      !entry ||
      typeof entry.evidenceId !== "string" ||
      entry.evidenceId.length < 1 ||
      entry.evidenceId.length > 128 ||
      !ID_PATTERN.test(entry.evidenceId) ||
      !ROLES.has(entry.role as HoidEvidenceBalanceRole) ||
      typeof entry.rationale !== "string" ||
      !isHoidCanonicalNarrativeText(entry.rationale, MAX_RATIONALE_LENGTH, true)
    ) return null;
    if (seen.has(entry.evidenceId)) return null;
    seen.add(entry.evidenceId);
    entries.push(Object.freeze({
      evidenceId: entry.evidenceId,
      role: entry.role as HoidEvidenceBalanceRole,
      rationale: entry.rationale,
    }));
  }
  if (
    seen.size !== evidenceIds.length ||
    evidenceIds.some(id => !seen.has(id))
  ) return null;

  entries.sort((left, right) => left.evidenceId.localeCompare(right.evidenceId));
  return Object.freeze({
    schemaVersion: 1,
    reviewerId: record.reviewerId,
    reviewedAt: record.reviewedAt,
    claimSha256,
    evidenceSha256,
    counterevidenceSearch: record.counterevidenceSearch,
    entries: Object.freeze(entries),
  });
}

/**
 * Produces a staging-only balance of reviewer assessments for an already
 * approved exact-unit claim. It never changes claim authority, spoiler
 * requirements, progress, provider requests or the reader-facing answer.
 *
 * Reviewer IDs are distinct labels, not authenticated identities. A host
 * must authenticate reviewers and persist signed receipts before production
 * use. A matching digest is integrity metadata, not a digital signature.
 */
export function reviewHoidEpistemicEvidenceBalance(
  input: HoidEvidenceBalanceReviewInput,
): HoidEvidenceBalanceReviewResult {
  const root = exactRecord(input, new Set(["claim", "evidence", "policies", "reviews"]));
  if (!root) return invalid("invalid-input");

  const claimValidation = validateHoidExactApprovedClaimAttestation(
    root.claim,
    root.evidence,
    root.policies,
  );
  if (claimValidation.status !== "valid") return invalid("invalid-approved-claim");
  const claim = claimValidation.claim;

  const evidenceIds = claim.evidenceIds;
  const rawReviews = denseArray(root.reviews, MAX_REVIEWS, MAX_REVIEWS);
  if (!rawReviews) return invalid("invalid-review");

  const reviews: HoidEvidenceBalanceReviewerSubmission[] = [];
  for (const rawReview of rawReviews) {
    const review = canonicalReview(
      rawReview,
      evidenceIds,
      claim.integrity.claimSha256,
      claim.integrity.evidenceSha256,
      claim.review.reviewerId,
      claim.review.reviewedAt,
    );
    if (!review) return invalid("invalid-review");
    reviews.push(review);
  }
  if (reviews[0].reviewerId === reviews[1].reviewerId) {
    return invalid("reviewer-not-independent");
  }

  const sortedReviews = [...reviews].sort((left, right) =>
    left.reviewerId.localeCompare(right.reviewerId),
  );
  const digestPayload = {
    schemaVersion: 1,
    claimSha256: claim.integrity.claimSha256,
    evidenceSha256: claim.integrity.evidenceSha256,
    reviews: sortedReviews.map(review => ({
      reviewerId: review.reviewerId,
      reviewedAt: review.reviewedAt,
      counterevidenceSearch: review.counterevidenceSearch,
      entries: review.entries,
    })),
  };
  const assessmentDigest = sha256Hex(JSON.stringify(digestPayload));
  const common = {
    reviewerCount: 2 as const,
    evidenceCount: evidenceIds.length,
    assessmentDigest,
    epistemicKind: classifyHoidClaimEpistemicKind(claim.intent, claim.assertionKind) ?? "unclassified",
    providerEgress: "none" as const,
    authorizationEffect: "none" as const,
    spoilerUnlockEffect: "none" as const,
    productionAuthority: "none" as const,
  };

  if (reviews.some(review => review.counterevidenceSearch !== "completed")) {
    return Object.freeze({
      status: "incomplete",
      reason: "counterevidence-search-not-completed",
      reviewerCount: 2,
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  }

  const first = new Map(reviews[0].entries.map(entry => [entry.evidenceId, entry]));
  const second = new Map(reviews[1].entries.map(entry => [entry.evidenceId, entry]));
  let disputedEvidenceCount = 0;
  const counts: Record<HoidEvidenceBalanceRole, number> = {
    supports: 0,
    challenges: 0,
    context: 0,
  };
  for (const evidenceId of evidenceIds) {
    const left = first.get(evidenceId);
    const right = second.get(evidenceId);
    if (!left || !right) return invalid("evidence-coverage-mismatch");
    if (left.role !== right.role) {
      disputedEvidenceCount += 1;
      continue;
    }
    counts[left.role] += 1;
  }

  if (disputedEvidenceCount > 0) {
    const result = Object.freeze({
      ...common,
      status: "disputed" as const,
      disputedEvidenceCount,
      counterevidenceSearchCompleted: true as const,
      note: "Los revisores discrepan en la valoración de una o más evidencias. No se publica un balance agregado hasta resolver esas discrepancias.",
    });
    SIGNING_METADATA.set(result, Object.freeze({
      assessmentDigest,
      claimSha256: claim.integrity.claimSha256,
      evidenceSha256: claim.integrity.evidenceSha256,
      reviewers: Object.freeze(sortedReviews.map(review => Object.freeze({
        reviewerId: review.reviewerId,
        reviewedAt: review.reviewedAt,
      }))),
    }));
    return result;
  }

  const note = claim.assertionKind === "theory"
    ? counts.challenges === 0
      ? "Este balance organiza indicios editoriales. Los revisores no registraron indicios contrarios en el conjunto examinado, pero esto no demuestra que no existan otras fuentes o contraejemplos; incluso un consenso favorable no confirma una teoría."
      : "Este balance organiza indicios editoriales; incluso un consenso favorable no confirma una teoría."
    : counts.challenges === 0
      ? "Los revisores no registraron indicios contrarios en el conjunto examinado. Esto no demuestra que no existan otras fuentes o contraejemplos."
      : "Los roles reflejan una valoración editorial de la relación de cada evidencia con la afirmación; no son una medida automática de verdad.";

  const result = Object.freeze({
    ...common,
    status: "consensus" as const,
    counts: Object.freeze({ ...counts }),
    counterevidenceSearchCompleted: true as const,
    note,
  });
  SIGNING_METADATA.set(result, Object.freeze({
    assessmentDigest,
    claimSha256: claim.integrity.claimSha256,
    evidenceSha256: claim.integrity.evidenceSha256,
    reviewers: Object.freeze(sortedReviews.map(review => Object.freeze({
      reviewerId: review.reviewerId,
      reviewedAt: review.reviewedAt,
    }))),
  }));
  return result;
}
