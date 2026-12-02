import { canonicalizeHoidAnswerBookScope, type HoidAnswerBookScope } from "./answerScope";
import { canonicalEvidenceScope, type HoidEvidenceCitation } from "./evidenceScope";
import { validEditionBoundReadingPositions } from "./editionProgressValidation";
import { isKnownHoidSource } from "./bibliography";
import { isHoidCursorProgressProjection } from "./cursorEvidenceRuntime";
import {
  fingerprintHoidCursorProgressProjection,
  type HoidCursorProgressFingerprintProjection,
} from "./cursorProgressFingerprint";
import {
  fingerprintHoidInvestigationScope,
  fingerprintHoidInvestigationSubject,
} from "./investigationIdentity";
import type {
  HoidInvestigationDomain,
  HoidInvestigationTopic,
} from "./investigationDomainTopics";
import {
  isHoidInvestigationPriorityPlan,
  type HoidInvestigationGapPriority,
  type HoidInvestigationPriorityPlanResult,
} from "./investigationPrioritization";
import {
  isHoidInvestigationRecommendationAssignment,
  type HoidInvestigationRecommendationAssignment,
} from "./investigationRecommendationAssignment";
import type { HoidEvidenceAnswer } from "./evidenceRuntime";
import {
  createHoidEditorialRuntime,
  getHoidEditorialRegistryStatus,
} from "./editorialRegistry";
import {
  HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS,
  getHoidInvestigationRecommendationRegistryStatus,
} from "./investigationRecommendationRegistry";
import type { ReadingPosition } from "./types";

export type HoidInvestigationRecommendationItem = Readonly<{
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  score: number;
  reasonCodes: HoidInvestigationGapPriority["reasonCodes"];
  claimId: string;
  text: string;
  evidenceIds: readonly string[];
  sources: readonly HoidEvidenceCitation[];
}>;

export type HoidInvestigationRecommendationResult =
  | Readonly<{
      status: "ready";
      stage: "evidence-authorized";
      subjectFingerprint: string;
      progressRevision: number;
      scopeFingerprint: string;
      items: readonly HoidInvestigationRecommendationItem[];
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-request"
        | "invalid-plan"
        | "invalid-subject"
        | "invalid-progress"
        | "invalid-scope"
        | "stale-plan"
        | "invalid-assignments"
        | "invalid-renderer-result"
        | "production-registry-incomplete"
        | "runtime-unavailable";
    }>;

const TRUSTED_RECOMMENDATION_RESULTS = new WeakSet<object>();

/** Only results emitted by the local evidence-authorized bridge may be used to explain recommendations. */
export function isHoidInvestigationRecommendationResult(
  value: unknown,
): value is Extract<HoidInvestigationRecommendationResult, { status: "ready" }> {
  return value !== null && typeof value === "object" &&
    TRUSTED_RECOMMENDATION_RESULTS.has(value as object);
}

type CanonicalProgress = Readonly<{
  revision: number;
  reading: readonly ReadingPosition[];
  startedBookIds: readonly string[];
  fingerprint: string;
}>;

type AuthorizedClaim = Readonly<{
  text: string;
  evidenceIds: readonly string[];
  sources: readonly HoidEvidenceCitation[];
}>;

const MAX_STARTED_BOOKS = 32;
const MAX_ASSIGNMENTS = 512;
const MAX_RECOMMENDATIONS = 5;
const MAX_CLAIM_TEXT = 4_000;
const MAX_EVIDENCE_PER_CLAIM = 16;

function exactRecord(value: unknown, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set([...required, ...optional]);
    const keys = Reflect.ownKeys(value);
    if (
      keys.length < required.length ||
      keys.length > allowed.size ||
      keys.some(key => typeof key !== "string" || !allowed.has(key))
    ) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
        return null;
      }
      result[key] = descriptor.value;
    }
    return required.every(key => Object.prototype.hasOwnProperty.call(result, key)) ? result : null;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
        Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
        return null;
      }
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalProgress(value: unknown): CanonicalProgress | null {
  if (!isHoidCursorProgressProjection(value)) return null;
  const record = exactRecord(value, ["status", "revision", "reading", "startedBookIds"]);
  if (!record || record.status !== "ready") return null;
  if (
    !record ||
    typeof record.revision !== "number" ||
    !Number.isSafeInteger(record.revision) ||
    record.revision < 0
  ) return null;

  const reading = validEditionBoundReadingPositions(record.reading);
  if (!reading) return null;
  const rawStarted = denseArray(record.startedBookIds, 1, MAX_STARTED_BOOKS);
  if (!rawStarted) return null;

  const started = new Set<string>();
  for (const value of rawStarted) {
    if (
      typeof value !== "string" ||
      value !== value.trim() ||
      !isKnownHoidSource(value) ||
      started.has(value)
    ) return null;
    started.add(value);
  }
  if (reading.some(position => !started.has(position.bookId))) return null;

  const startedBookIds = Object.freeze([...started].sort());
  const projection: HoidCursorProgressFingerprintProjection = Object.freeze({
    revision: record.revision,
    reading: Object.freeze(reading),
    startedBookIds,
  });
  return Object.freeze({
    revision: record.revision,
    reading: projection.reading,
    startedBookIds,
    fingerprint: fingerprintHoidCursorProgressProjection(projection),
  });
}

function canonicalAssignments(value: unknown): readonly HoidInvestigationRecommendationAssignment[] | null {
  const values = denseArray(value, 0, MAX_ASSIGNMENTS);
  if (!values) return null;
  const seen = new Set<string>();
  const result: HoidInvestigationRecommendationAssignment[] = [];
  for (const value of values) {
    if (!isHoidInvestigationRecommendationAssignment(value)) return null;
    const key = [
      value.subjectFingerprint,
      value.domain,
      value.topic,
    ].join("\n");
    if (seen.has(key)) return null;
    seen.add(key);
    result.push(value);
  }
  return Object.freeze(result);
}

function canonicalEvidenceCitation(value: unknown): HoidEvidenceCitation | null {
  const record = exactRecord(value, [
    "evidenceId",
    "sourceBookId",
    "sourceChapter",
    "locatorId",
    "unlockBookId",
    "unlockChapter",
  ]);
  if (
    !record ||
    typeof record.evidenceId !== "string" ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u.test(record.evidenceId)
  ) return null;
  const scope = canonicalEvidenceScope(
    {
      bookId: record.sourceBookId,
      chapter: record.sourceChapter,
      locatorId: record.locatorId,
    },
    {
      bookId: record.unlockBookId,
      chapter: record.unlockChapter,
    },
  );
  if (!scope) return null;
  return Object.freeze({
    evidenceId: record.evidenceId,
    ...scope,
  });
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function authorizedClaim(
  value: unknown,
  claimId: string,
  reading: readonly ReadingPosition[],
  bookScope: HoidAnswerBookScope,
): AuthorizedClaim | null | "abstain" {
  const statusRecord = exactRecord(value, ["status"], [
    "reason",
    "text",
    "claimIds",
    "evidenceIds",
    "sources",
    "segments",
    "layout",
    "progressBinding",
  ]);
  if (!statusRecord) return null;
  if (statusRecord.status === "abstain") return "abstain";
  if (statusRecord.status !== "authorized") return null;
  const answer = exactRecord(value, [
    "status",
    "text",
    "claimIds",
    "evidenceIds",
    "sources",
    "segments",
  ], ["reason", "layout", "progressBinding"]);
  if (!answer) return null;
  if (
    typeof answer.text !== "string" ||
    answer.text.length < 1 ||
    answer.text.length > MAX_CLAIM_TEXT ||
    answer.text !== answer.text.trim() ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(answer.text)
  ) return null;

  const claimIds = denseArray(answer.claimIds, 1, 1);
  const evidenceIdsRaw = denseArray(answer.evidenceIds, 1, MAX_EVIDENCE_PER_CLAIM);
  const rawSources = denseArray(answer.sources, 1, MAX_EVIDENCE_PER_CLAIM);
  const rawSegments = denseArray(answer.segments, 1, 1);
  if (!claimIds || !evidenceIdsRaw || !rawSources || !rawSegments) return null;
  if (claimIds[0] !== claimId) return null;

  const evidenceIds: string[] = [];
  const evidenceSet = new Set<string>();
  for (const id of evidenceIdsRaw) {
    if (
      typeof id !== "string" ||
      !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u.test(id) ||
      evidenceSet.has(id)
    ) return null;
    evidenceSet.add(id);
    evidenceIds.push(id);
  }
  if (rawSources.length !== evidenceIds.length) return null;

  const sources: HoidEvidenceCitation[] = [];
  const representedBooks = new Set<string>();
  for (let index = 0; index < rawSources.length; index += 1) {
    const source = canonicalEvidenceCitation(rawSources[index]);
    if (
      !source ||
      source.evidenceId !== evidenceIds[index] ||
      !bookScope.bookIds.includes(source.sourceBookId)
    ) return null;
    const position = reading.find(item => item.bookId === source.unlockBookId);
    if (!position || !(
      position.completed === true ||
      (typeof position.chapter === "number" && position.chapter >= source.unlockChapter)
    )) return null;
    representedBooks.add(source.sourceBookId);
    sources.push(source);
  }

  if (bookScope.mode === "single-work") {
    if (representedBooks.size !== 1 || !representedBooks.has(bookScope.bookIds[0])) return null;
  } else if (
    representedBooks.size !== bookScope.bookIds.length ||
    !bookScope.bookIds.every(bookId => representedBooks.has(bookId))
  ) return null;

  const segment = exactRecord(rawSegments[0], ["claimId", "text", "evidenceIds"]);
  if (
    !segment ||
    segment.claimId !== claimId ||
    segment.text !== answer.text
  ) return null;
  const segmentEvidence = denseArray(segment.evidenceIds, 1, MAX_EVIDENCE_PER_CLAIM);
  if (!segmentEvidence || !sameStrings(segmentEvidence as readonly string[], evidenceIds)) return null;

  return Object.freeze({
    text: answer.text,
    evidenceIds: Object.freeze(evidenceIds),
    sources: Object.freeze(sources),
  });
}

/**
 * Converts priority-only gaps into user-facing recommendations only when a
 * code-reviewed assignment maps the exact subject/domain/topic to an approved
 * recommendation claim and HoidEvidenceRuntime independently authorizes that
 * claim against the current edition-bound progress.
 *
 * This application boundary accepts no renderer or assignment injection. It
 * reads the code-owned editorial registries and constructs the local runtime
 * itself; model providers cannot supply prose or replace the evidence authority.
 */
export function renderHoidInvestigationRecommendations(
  input: unknown,
): HoidInvestigationRecommendationResult {
  const request = exactRecord(input, [
    "plan",
    "subjectLabel",
    "progressProjection",
    "bookScope",
  ], ["limit"]);
  if (!request) return Object.freeze({ status: "unavailable", reason: "invalid-request" });

  if (!isHoidInvestigationPriorityPlan(request.plan)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-plan" });
  }
  const plan = request.plan as Extract<HoidInvestigationPriorityPlanResult, { status: "ready" }>;

  const subjectFingerprint = fingerprintHoidInvestigationSubject(request.subjectLabel);
  if (!subjectFingerprint) return Object.freeze({ status: "unavailable", reason: "invalid-subject" });
  if (subjectFingerprint !== plan.subjectFingerprint) {
    return Object.freeze({ status: "unavailable", reason: "stale-plan" });
  }

  const progress = canonicalProgress(request.progressProjection);
  if (!progress) return Object.freeze({ status: "unavailable", reason: "invalid-progress" });
  if (progress.revision !== plan.progressRevision) {
    return Object.freeze({ status: "unavailable", reason: "stale-plan" });
  }

  const bookScope = canonicalizeHoidAnswerBookScope(request.bookScope);
  if (!bookScope || !bookScope.bookIds.every(bookId => progress.startedBookIds.includes(bookId))) {
    return Object.freeze({ status: "unavailable", reason: "invalid-scope" });
  }
  const scopeFingerprint = fingerprintHoidInvestigationScope(
    progress.revision,
    progress.fingerprint,
    bookScope,
  );
  if (!scopeFingerprint || scopeFingerprint !== plan.scopeFingerprint) {
    return Object.freeze({ status: "unavailable", reason: "stale-plan" });
  }

  if (
    getHoidEditorialRegistryStatus() !== "ready" ||
    getHoidInvestigationRecommendationRegistryStatus() !== "ready"
  ) {
    return Object.freeze({ status: "unavailable", reason: "production-registry-incomplete" });
  }

  const assignments = canonicalAssignments(HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS);
  if (!assignments) return Object.freeze({ status: "unavailable", reason: "invalid-assignments" });

  // Construct the only accepted runtime internally from the immutable,
  // code-owned editorial registry. No caller-supplied renderer, selector,
  // assignment list, or provider object crosses this boundary.
  const runtime = createHoidEditorialRuntime(null);
  if (!runtime) return Object.freeze({ status: "unavailable", reason: "runtime-unavailable" });
  const renderApprovedClaimById = runtime.renderApprovedClaimById.bind(runtime);

  const limit = request.limit === undefined ? 3 : request.limit;
  if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 1 || limit > MAX_RECOMMENDATIONS) {
    return Object.freeze({ status: "unavailable", reason: "invalid-request" });
  }

  const byTopic = new Map<string, HoidInvestigationRecommendationAssignment>();
  for (const assignment of assignments) {
    if (assignment.subjectFingerprint !== subjectFingerprint) continue;
    byTopic.set([assignment.domain, assignment.topic].join("\n"), assignment);
  }

  const items: HoidInvestigationRecommendationItem[] = [];
  for (const priority of plan.items) {
    if (items.length >= limit) break;
    const assignment = byTopic.get([priority.domain, priority.topic].join("\n"));
    if (!assignment) continue;

    let rawAnswer: HoidEvidenceAnswer;
    try {
      rawAnswer = renderApprovedClaimById(assignment.claimId, progress.reading);
    } catch {
      return Object.freeze({ status: "unavailable", reason: "invalid-renderer-result" });
    }
    const claim = authorizedClaim(rawAnswer, assignment.claimId, progress.reading, bookScope);
    if (claim === "abstain") continue;
    if (!claim) return Object.freeze({ status: "unavailable", reason: "invalid-renderer-result" });

    items.push(Object.freeze({
      domain: priority.domain,
      topic: priority.topic,
      score: priority.score,
      reasonCodes: Object.freeze([...priority.reasonCodes]),
      claimId: assignment.claimId,
      text: claim.text,
      evidenceIds: claim.evidenceIds,
      sources: claim.sources,
    }));
  }

  const result = Object.freeze({
    status: "ready" as const,
    stage: "evidence-authorized" as const,
    subjectFingerprint,
    progressRevision: progress.revision,
    scopeFingerprint,
    items: Object.freeze(items),
  });
  TRUSTED_RECOMMENDATION_RESULTS.add(result);
  return result;
}
