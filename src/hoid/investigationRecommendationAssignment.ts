import {
  isHoidInvestigationDomain,
  isHoidInvestigationTopic,
  type HoidInvestigationDomain,
  type HoidInvestigationTopic,
} from "./investigationDomainTopics";
import { sha256Hex } from "./sha256";

export type HoidInvestigationRecommendationAssignmentCore = Readonly<{
  schemaVersion: 1;
  subjectFingerprint: string;
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  claimId: string;
}>;

export type HoidInvestigationRecommendationAssignment = HoidInvestigationRecommendationAssignmentCore & Readonly<{
  review: Readonly<{
    status: "approved";
    origin: "original-editorial";
    reviewerId: string;
    reviewedAt: string;
    assignmentSha256: string;
  }>;
  integrity: Readonly<{
    schemaVersion: 1;
    assignmentSha256: string;
    reviewSha256: string;
  }>;
}>;

const TRUSTED_ASSIGNMENTS = new WeakSet<object>();
const SHA256 = /^[a-f0-9]{64}$/u;
const CLAIM_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const REVIEWER_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/u;

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of ownKeys) {
      if (typeof key !== "string" || !keys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
        return null;
      }
      result[key] = descriptor.value;
    }
    return keys.every(key => Object.prototype.hasOwnProperty.call(result, key)) ? result : null;
  } catch {
    return null;
  }
}

function canonicalCore(value: unknown): HoidInvestigationRecommendationAssignmentCore | null {
  const record = exactRecord(value, ["schemaVersion", "subjectFingerprint", "domain", "topic", "claimId"]);
  if (
    !record ||
    record.schemaVersion !== 1 ||
    typeof record.subjectFingerprint !== "string" ||
    !SHA256.test(record.subjectFingerprint) ||
    !isHoidInvestigationDomain(record.domain) ||
    !isHoidInvestigationTopic(record.domain, record.topic) ||
    typeof record.claimId !== "string" ||
    record.claimId !== record.claimId.trim() ||
    record.claimId.length < 1 ||
    record.claimId.length > 128 ||
    !CLAIM_ID.test(record.claimId)
  ) return null;

  return Object.freeze({
    schemaVersion: 1,
    subjectFingerprint: record.subjectFingerprint,
    domain: record.domain,
    topic: record.topic,
    claimId: record.claimId,
  });
}

function canonicalReviewer(value: unknown): Readonly<{ reviewerId: string; reviewedAt: string }> | null {
  const record = exactRecord(value, ["reviewerId", "reviewedAt"]);
  if (
    !record ||
    typeof record.reviewerId !== "string" ||
    !REVIEWER_ID.test(record.reviewerId) ||
    typeof record.reviewedAt !== "string"
  ) return null;
  const parsed = Date.parse(record.reviewedAt);
  try {
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== record.reviewedAt) return null;
  } catch {
    return null;
  }
  return Object.freeze({ reviewerId: record.reviewerId, reviewedAt: record.reviewedAt });
}

function assignmentDigest(core: HoidInvestigationRecommendationAssignmentCore): string {
  return sha256Hex(JSON.stringify([
    "hoid-investigation-recommendation-assignment-v1",
    core.schemaVersion,
    core.subjectFingerprint,
    core.domain,
    core.topic,
    core.claimId,
  ]));
}

function reviewDigest(
  core: HoidInvestigationRecommendationAssignmentCore,
  reviewer: Readonly<{ reviewerId: string; reviewedAt: string }>,
  digest: string,
): string {
  return sha256Hex(JSON.stringify([
    "hoid-investigation-recommendation-review-v1",
    "approved",
    "original-editorial",
    reviewer.reviewerId,
    reviewer.reviewedAt,
    assignmentDigest(core),
    digest,
  ]));
}

/**
 * Create a locally trusted mapping from one subject/topic gap to one approved
 * recommendation claim. The claim itself is independently revalidated by
 * HoidEvidenceRuntime at render time.
 *
 * Hashes detect accidental drift; they are not signatures and do not
 * authenticate reviewer identity. The registry remains a code-reviewed
 * editorial artifact, not user-editable data.
 */
export function createHoidInvestigationRecommendationAssignment(
  coreInput: unknown,
  reviewerInput: unknown,
): HoidInvestigationRecommendationAssignment | null {
  const core = canonicalCore(coreInput);
  const reviewer = canonicalReviewer(reviewerInput);
  if (!core || !reviewer) return null;

  const assignmentSha256 = assignmentDigest(core);
  const reviewSha256 = reviewDigest(core, reviewer, assignmentSha256);
  const assignment: HoidInvestigationRecommendationAssignment = Object.freeze({
    ...core,
    review: Object.freeze({
      status: "approved",
      origin: "original-editorial",
      reviewerId: reviewer.reviewerId,
      reviewedAt: reviewer.reviewedAt,
      assignmentSha256,
    }),
    integrity: Object.freeze({
      schemaVersion: 1,
      assignmentSha256,
      reviewSha256,
    }),
  });
  TRUSTED_ASSIGNMENTS.add(assignment);
  return assignment;
}

function hasValidAssignmentIntegrity(value: unknown): boolean {
  const outer = exactRecord(value, [
    "schemaVersion",
    "subjectFingerprint",
    "domain",
    "topic",
    "claimId",
    "review",
    "integrity",
  ]);
  if (!outer) return false;
  const core = canonicalCore({
    schemaVersion: outer.schemaVersion,
    subjectFingerprint: outer.subjectFingerprint,
    domain: outer.domain,
    topic: outer.topic,
    claimId: outer.claimId,
  });
  const review = exactRecord(outer.review, [
    "status",
    "origin",
    "reviewerId",
    "reviewedAt",
    "assignmentSha256",
  ]);
  const integrity = exactRecord(outer.integrity, [
    "schemaVersion",
    "assignmentSha256",
    "reviewSha256",
  ]);
  if (!core || !review || !integrity || integrity.schemaVersion !== 1) return false;
  if (review.status !== "approved" || review.origin !== "original-editorial") return false;
  const reviewer = canonicalReviewer({
    reviewerId: review.reviewerId,
    reviewedAt: review.reviewedAt,
  });
  if (!reviewer) return false;

  const expectedAssignmentDigest = assignmentDigest(core);
  return review.assignmentSha256 === expectedAssignmentDigest &&
    integrity.assignmentSha256 === expectedAssignmentDigest &&
    integrity.reviewSha256 === reviewDigest(core, reviewer, expectedAssignmentDigest);
}

/** Only factory-created, integrity-valid assignments are accepted by the bridge. */
export function isHoidInvestigationRecommendationAssignment(
  value: unknown,
): value is HoidInvestigationRecommendationAssignment {
  return value !== null &&
    typeof value === "object" &&
    TRUSTED_ASSIGNMENTS.has(value as object) &&
    hasValidAssignmentIntegrity(value);
}
