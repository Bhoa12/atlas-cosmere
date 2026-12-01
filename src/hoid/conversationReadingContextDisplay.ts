import { canonicalizeHoidAnswerBookScope, type HoidAnswerBookScope } from "./answerScope";
import { HOID_SOURCE_BIBLIOGRAPHY, isKnownHoidSource } from "./bibliography";
import { getHoidReadingManifest } from "./readingManifest";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";

export type HoidConversationReadingContextDisplayPosition =
  | Readonly<{
      bookId: string;
      title: string;
      status: "in-progress";
      currentUnit: Readonly<{
        chapterNumber: number;
        ordinal: number;
        labelAmbiguous: boolean;
      }>;
      completedThroughOrdinal: number | null;
      completedThroughChapter: number | null;
      nextLockedUnitOrdinal: number;
      manifestCoverage: "verified-numbered-chapters" | "partial-before-ambiguous-chapter";
    }>
  | Readonly<{
      bookId: string;
      title: string;
      status: "completed";
      completedThrough: "entire-work";
    }>;

export type HoidConversationReadingContextDisplayV3 = Readonly<{
  schemaVersion: 1;
  kind: "hoid-conversation-reading-context-display";
  scope: HoidAnswerBookScope;
  positions: readonly HoidConversationReadingContextDisplayPosition[];
  authorizationEffect: "none";
}>;

type DataRecord = Record<string, unknown>;

const CONTEXT_KEYS = [
  "schemaVersion",
  "kind",
  "revision",
  "progressFingerprint",
  "updatedAt",
  "positions",
  "startedCount",
  "inProgressCount",
  "completedCount",
  "trackableWorkCount",
  "trackableUnstartedCount",
  "untrackedWorkCount",
  "catalogSize",
  "unitScope",
] as const;
const POSITION_KEYS = [
  "bookId",
  "title",
  "status",
  "order",
  "currentUnit",
  "completedThroughOrdinal",
  "completedThroughChapter",
  "nextLockedUnitOrdinal",
  "manifestCoverage",
  "completedThrough",
] as const;
const CURRENT_UNIT_KEYS = [
  "unitId",
  "ordinal",
  "chapterNumber",
  "chapterLabelAmbiguous",
] as const;
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const WORK_TITLES = new Map(HOID_SOURCE_BIBLIOGRAPHY.map(work => [work.id, work.title] as const));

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
    const result = Object.create(null) as DataRecord;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    if (requiredKeys.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) ||
        Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function nonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function validTimestamp(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  try {
    return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
  } catch {
    return false;
  }
}

function canonicalPosition(value: unknown): HoidConversationReadingContextDisplayPosition | null {
  try {
    const statusDescriptor = value !== null && typeof value === "object"
      ? Object.getOwnPropertyDescriptor(value, "status")
      : undefined;
    if (!statusDescriptor ||
      !Object.prototype.hasOwnProperty.call(statusDescriptor, "value")) return null;
    const status = statusDescriptor.value;
    const inProgressKeys = [
      "bookId",
      "title",
      "status",
      "order",
      "currentUnit",
      "completedThroughOrdinal",
      "completedThroughChapter",
      "nextLockedUnitOrdinal",
      "manifestCoverage",
    ] as const;
    const completedKeys = ["bookId", "title", "status", "order", "completedThrough"] as const;
    const record = status === "in-progress"
      ? exactRecord(value, inProgressKeys,
          ["bookId", "title", "status", "currentUnit", "completedThroughOrdinal",
            "completedThroughChapter", "nextLockedUnitOrdinal", "manifestCoverage"])
      : status === "completed"
        ? exactRecord(value, completedKeys, ["bookId", "title", "status", "completedThrough"])
        : null;
    if (!record ||
      typeof record.bookId !== "string" ||
      !isKnownHoidSource(record.bookId) ||
      typeof record.title !== "string" ||
      record.title !== WORK_TITLES.get(record.bookId) ||
      record.title.length > 256) return null;

    if (record.order !== undefined && !nonNegativeInteger(record.order)) return null;

    if (status === "completed") {
      if (record.completedThrough !== "entire-work") return null;
      return Object.freeze({
        bookId: record.bookId,
        title: record.title,
        status: "completed" as const,
        completedThrough: "entire-work" as const,
      });
    }

    const current = exactRecord(record.currentUnit, CURRENT_UNIT_KEYS);
    if (!current ||
      typeof current.unitId !== "string" ||
      current.unitId.length === 0 ||
      current.unitId.length > 256 ||
      !positiveInteger(current.ordinal) ||
      !positiveInteger(current.chapterNumber) ||
      typeof current.chapterLabelAmbiguous !== "boolean" ||
      (record.completedThroughOrdinal !== null &&
        (!nonNegativeInteger(record.completedThroughOrdinal) ||
          record.completedThroughOrdinal >= current.ordinal)) ||
      (record.completedThroughChapter !== null &&
        !nonNegativeInteger(record.completedThroughChapter)) ||
      record.nextLockedUnitOrdinal !== current.ordinal ||
      (record.manifestCoverage !== "verified-numeric-chapters" &&
        record.manifestCoverage !== "partial-before-ambiguous-chapter")) return null;

    const exactCursor = createHoidUnitProgressCursor(record.bookId, {
      chapterNumber: current.chapterNumber,
      unitId: current.unitId,
    });
    if (exactCursor.status !== "ready" ||
      exactCursor.cursor.reference.ordinal !== current.ordinal ||
      exactCursor.cursor.reference.labelAmbiguous !== current.chapterLabelAmbiguous ||
      exactCursor.boundary.completedThroughOrdinal !== record.completedThroughOrdinal ||
      (exactCursor.boundary.legacyReadingPosition?.chapter ?? null) !== record.completedThroughChapter ||
      exactCursor.boundary.currentOrdinal !== record.nextLockedUnitOrdinal ||
      exactCursor.boundary.currentChapterNumber !== current.chapterNumber) return null;

    const manifest = getHoidReadingManifest(record.bookId);
    if (manifest.status !== "ready" || manifest.manifest.coverage !== record.manifestCoverage) return null;

    return Object.freeze({
      bookId: record.bookId,
      title: record.title,
      status: "in-progress" as const,
      currentUnit: Object.freeze({
        chapterNumber: current.chapterNumber as number,
        ordinal: current.ordinal as number,
        labelAmbiguous: current.chapterLabelAmbiguous as boolean,
      }),
      completedThroughOrdinal: record.completedThroughOrdinal as number | null,
      completedThroughChapter: record.completedThroughChapter as number | null,
      nextLockedUnitOrdinal: record.nextLockedUnitOrdinal as number,
      manifestCoverage: record.manifestCoverage as "verified-numeric-chapters" | "partial-before-ambiguous-chapter",
    });
  } catch {
    return null;
  }
}

/**
 * Produces a UI-only projection of the trusted gateway's local reading context.
 * It requires the exact work scope of the answer and strips progress fingerprints,
 * revisions, unit IDs, manifest IDs, evidence IDs and all source text.
 *
 * The projection is descriptive only: it never authorizes or unlocks narrative
 * claims. Missing or malformed context is withheld rather than approximated.
 */
export function projectHoidConversationReadingContextForDisplay(
  value: unknown,
  scopeInput: unknown,
): HoidConversationReadingContextDisplayV3 | null {
  const scope = canonicalizeHoidAnswerBookScope(scopeInput);
  const context = exactRecord(value, CONTEXT_KEYS);
  if (!scope || !context ||
    context.schemaVersion !== 1 ||
    context.kind !== "unit-progress-reading-context" ||
    !nonNegativeInteger(context.revision) ||
    typeof context.progressFingerprint !== "string" ||
    !SHA256_PATTERN.test(context.progressFingerprint) ||
    !validTimestamp(context.updatedAt) ||
    context.unitScope !== "verified-numbered-chapters-only") return null;

  const rawPositions = denseArray(context.positions, 256);
  if (!rawPositions) return null;
  const startedCount = context.startedCount;
  const inProgressCount = context.inProgressCount;
  const completedCount = context.completedCount;
  const trackableWorkCount = context.trackableWorkCount;
  const trackableUnstartedCount = context.trackableUnstartedCount;
  const untrackedWorkCount = context.untrackedWorkCount;
  const catalogSize = context.catalogSize;
  if (!nonNegativeInteger(startedCount) ||
    !nonNegativeInteger(inProgressCount) ||
    !nonNegativeInteger(completedCount) ||
    !nonNegativeInteger(trackableWorkCount) ||
    !nonNegativeInteger(trackableUnstartedCount) ||
    !nonNegativeInteger(untrackedWorkCount) ||
    !nonNegativeInteger(catalogSize) ||
    startedCount !== rawPositions.length ||
    inProgressCount + completedCount !== startedCount ||
    trackableUnstartedCount > trackableWorkCount ||
    trackableWorkCount + untrackedWorkCount !== catalogSize) return null;

  const positions = new Map<string, HoidConversationReadingContextDisplayPosition>();
  let actualInProgress = 0;
  let actualCompleted = 0;
  for (const rawPosition of rawPositions) {
    const position = canonicalPosition(rawPosition);
    if (!position || positions.has(position.bookId)) return null;
    positions.set(position.bookId, position);
    if (position.status === "in-progress") actualInProgress += 1;
    else actualCompleted += 1;
  }
  if (actualInProgress !== inProgressCount || actualCompleted !== completedCount) return null;

  const scopedPositions: HoidConversationReadingContextDisplayPosition[] = [];
  for (const bookId of scope.bookIds) {
    const position = positions.get(bookId);
    if (!position) return null;
    scopedPositions.push(position);
  }

  return Object.freeze({
    schemaVersion: 1,
    kind: "hoid-conversation-reading-context-display",
    scope,
    positions: Object.freeze(scopedPositions),
    authorizationEffect: "none",
  });
}
