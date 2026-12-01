import {
  validateHoidCursorProgressSnapshot,
  type HoidCursorProgressPosition,
} from "./cursorProgressLedger";
import type {
  HoidEvidenceAnswer,
  HoidEvidenceRecommendationResult,
  HoidEvidenceRuntime,
  HoidClaimIntent,
  HoidRuntimeCallOptions,
} from "./evidenceRuntime";
import { projectHoidCursorPositionToBoundary } from "./readingBoundary";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { buildHoidCursorReadingContext } from "./cursorReadingContext";
import { composeHoidReadingAwareRecommendations } from "./readingAwareRecommendations";
import type { ReadingPosition } from "./types";
import { createHoidCursorAnswerProgressBinding } from "./cursorProgressFingerprint";

export type HoidCursorProgressProjection =
  | Readonly<{
      status: "ready";
      revision: number;
      reading: readonly ReadingPosition[];
      /** Works already started, including chapter one before any chapter is complete. */
      startedBookIds: readonly string[];
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-snapshot" | "cursor-unavailable";
    }>;

const TRUSTED_CURSOR_PROGRESS_PROJECTIONS = new WeakSet<object>();

/** Only projections emitted by the validated cursor facade carry this capability. */
export function isHoidCursorProgressProjection(
  value: unknown,
): value is Extract<HoidCursorProgressProjection, { status: "ready" }> {
  return value !== null && typeof value === "object" && TRUSTED_CURSOR_PROGRESS_PROJECTIONS.has(value as object);
}

const ANSWER_REQUEST_KEYS = new Set(["question", "progress", "intent", "entityIds", "selectionBudget", "bookScope", "chapterScope"]);
const MAX_RECOMMENDATION_LIMIT = 20;

function canonicalDataRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowedKeys.has(key)) return null;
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

function toReadingPosition(
  position: HoidCursorProgressPosition,
): ReadingPosition | null | undefined {
  const projection = projectHoidCursorPositionToBoundary(position);
  if (projection === null) return undefined;
  return projection.safeReadingPosition;
}

/**
 * Convert a fully validated v2 cursor snapshot into the compatibility reading
 * shape consumed by HoidEvidenceRuntime. A partial cursor identifies the
 * chapter currently open in Atlas, so only currentChapter - 1 is considered
 * completed and eligible for spoiler authorization. Chapter one therefore
 * contributes no completed ReadingPosition. Explicit completion alone unlocks
 * the entire work. Every cursor is revalidated against its edition manifest.
 */
export function projectHoidCursorProgressSnapshot(
  value: unknown,
): HoidCursorProgressProjection {
  const validation = validateHoidCursorProgressSnapshot(value);
  if (validation.status !== "valid") {
    return Object.freeze({ status: "unavailable", reason: "invalid-snapshot" });
  }

  const reading: ReadingPosition[] = [];
  const startedBookIds: string[] = [];
  for (const position of validation.snapshot.positions) {
    const projected = toReadingPosition(position);
    if (projected === undefined) {
      return Object.freeze({ status: "unavailable", reason: "cursor-unavailable" });
    }
    startedBookIds.push(position.bookId);
    // A cursor on chapter one is valid, but no chapter has been completed yet.
    // Do not manufacture chapter zero or authorize any chapter-level evidence.
    if (projected !== null) reading.push(projected);
  }

  const projection = Object.freeze({
    status: "ready" as const,
    revision: validation.snapshot.revision,
    reading: Object.freeze(reading),
    startedBookIds: Object.freeze(startedBookIds),
  });
  TRUSTED_CURSOR_PROGRESS_PROJECTIONS.add(projection);
  return projection;
}

function blockedAnswer(text: string): HoidEvidenceAnswer {
  return Object.freeze({
    status: "blocked",
    reason: "invalid-input",
    text,
    claimIds: Object.freeze([]),
    evidenceIds: Object.freeze([]),
    sources: Object.freeze([]),
  });
}

function invalidRecommendation(): HoidEvidenceRecommendationResult {
  return Object.freeze({
    status: "abstain",
    reason: "invalid-progress",
    items: Object.freeze([]) as readonly [],
  });
}

/**
 * Cursor-native production boundary over the strict evidence runtime.
 *
 * Callers supply the authoritative v2 snapshot. The facade projects only the
 * completed-through portion into the legacy ReadingPosition contract so the
 * existing evidence core can be reused without weakening the cursor boundary.
 * Provider selection and final editorial rendering remain inside
 * HoidEvidenceRuntime.
 */
export class HoidCursorEvidenceRuntime {
  constructor(private readonly runtime: HoidEvidenceRuntime) {}

  async answer(input: unknown, options?: HoidRuntimeCallOptions): Promise<HoidEvidenceAnswer> {
    const request = canonicalDataRecord(input, ANSWER_REQUEST_KEYS);
    if (
      request === null ||
      !Object.prototype.hasOwnProperty.call(request, "question") ||
      !Object.prototype.hasOwnProperty.call(request, "progress") ||
      typeof request.question !== "string"
    ) {
      return blockedAnswer("La solicitud o el snapshot de lectura no tienen un formato válido. Hoid no ampliará el contexto.");
    }

    const intent = request.intent === undefined ? "explain" : request.intent;
    if (intent !== "explain" && intent !== "recommend" && intent !== "context") {
      return blockedAnswer("La intención de la consulta no es válida. Hoid no enviará datos ambiguos al selector.");
    }

    const projection = projectHoidCursorProgressSnapshot(request.progress);
    if (projection.status !== "ready") {
      return blockedAnswer("El progreso por cursores no puede validarse contra la edición. Hoid no consultará al selector.");
    }

    const answer = await this.runtime.answer({
      question: request.question,
      intent: intent as HoidClaimIntent,
      reading: [...projection.reading],
      ...(Object.prototype.hasOwnProperty.call(request, "entityIds")
        ? { entityIds: request.entityIds }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(request, "selectionBudget")
        ? { selectionBudget: request.selectionBudget }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(request, "bookScope")
        ? { bookScope: request.bookScope }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(request, "chapterScope")
        ? { chapterScope: request.chapterScope }
        : {}),
    }, options);
    if (answer.status !== "authorized") return answer;

    // Bind the result to the exact validated v2 projection used for selection.
    // This receipt detects stale presentation; it is not a signature or grant.
    return Object.freeze({
      ...answer,
      progressBinding: createHoidCursorAnswerProgressBinding(projection),
    });
  }

  recommend(
    progress: unknown,
    limit = 3,
  ): HoidEvidenceRecommendationResult {
    if (
      typeof limit !== "number" ||
      !Number.isSafeInteger(limit) ||
      limit < 0 ||
      limit > MAX_RECOMMENDATION_LIMIT
    ) {
      return invalidRecommendation();
    }

    const projection = projectHoidCursorProgressSnapshot(progress);
    if (projection.status !== "ready") return invalidRecommendation();
    const readingContext = buildHoidCursorReadingContext(progress);
    if (readingContext.status !== "ready") return invalidRecommendation();

    // The existing metadata-only catalogue recommender supplies unstarted
    // candidates. The reading-aware composer adds active works first, using
    // the exact current chapter from the validated v2 cursor context.
    const candidates = this.runtime.recommend([...projection.reading], HOID_SOURCE_BIBLIOGRAPHY.length);
    if (candidates.status !== "ready") return candidates;
    const started = new Set(projection.startedBookIds);
    const unreadCandidates = candidates.items.filter(item => !started.has(item.sourceId));
    const items = composeHoidReadingAwareRecommendations(
      readingContext.context,
      unreadCandidates,
      limit,
    );
    if (!items) return invalidRecommendation();
    return Object.freeze({
      status: "ready",
      items,
    });
  }
}

/** Convenience factory for dependency-injection composition roots. */
export function createHoidCursorEvidenceRuntime(
  runtime: HoidEvidenceRuntime,
): HoidCursorEvidenceRuntime {
  return new HoidCursorEvidenceRuntime(runtime);
}
