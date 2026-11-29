import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { projectHoidCursorProgressSnapshot } from "./cursorEvidenceRuntime";
import { fingerprintHoidCursorProgressProjection } from "./cursorProgressFingerprint";
import {
  validateHoidCursorProgressSnapshot,
  type HoidCursorProgressPosition,
} from "./cursorProgressLedger";
import { projectHoidCursorPositionToBoundary } from "./readingBoundary";
import { getHoidReadingManifest } from "./readingManifest";

export type HoidReadingCatalogueProgressScope = Readonly<{
  revision: number;
  fingerprint: string;
}>;

export type HoidReadingCatalogueTrackingCoverage =
  | "verified-numeric-chapters"
  | "partial-before-ambiguous-chapter";

export type HoidReadingCatalogueInProgressItem = Readonly<{
  kind: "in-progress";
  workId: string;
  title: string;
  currentPosition:
    | Readonly<{
        kind: "numbered-chapter";
        chapterNumber: number;
        completedThroughChapter: number | null;
      }>
    | Readonly<{
        kind: "exact-unit";
        chapterNumber: number;
        ordinal: number;
        completedThroughChapter: number | null;
      }>;
  trackingCoverage: HoidReadingCatalogueTrackingCoverage;
}>;

export type HoidReadingCatalogueCompletedItem = Readonly<{
  kind: "completed";
  workId: string;
  title: string;
}>;

export type HoidReadingCatalogueTrackableUnstartedItem = Readonly<{
  kind: "trackable-unstarted";
  workId: string;
  title: string;
  trackingCoverage: HoidReadingCatalogueTrackingCoverage;
  verifiedUnitCount: number;
}>;

export type HoidReadingCatalogueUntrackedItem = Readonly<{
  kind: "tracking-unavailable";
  workId: string;
  title: string;
  reason: "segmentation-unverified";
}>;

export type HoidReadingCatalogueOverview =
  | Readonly<{
      status: "ready";
      progressRevision: number;
      totalWorkCount: number;
      counts: Readonly<{
        inProgress: number;
        completed: number;
        trackableUnstarted: number;
        trackingUnavailable: number;
      }>;
      inProgress: readonly HoidReadingCatalogueInProgressItem[];
      completed: readonly HoidReadingCatalogueCompletedItem[];
      trackableUnstarted: readonly HoidReadingCatalogueTrackableUnstartedItem[];
      trackingUnavailable: readonly HoidReadingCatalogueUntrackedItem[];
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-progress"
        | "invalid-scope"
        | "stale-progress"
        | "manifest-inconsistent";
    }>;

const SHA256_PATTERN = /^[a-f0-9]{64}$/u;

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

    const record = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      record[key] = descriptor.value;
    }
    return record;
  } catch {
    return null;
  }
}

function canonicalScope(value: unknown): HoidReadingCatalogueProgressScope | null {
  const record = exactRecord(value, ["revision", "fingerprint"]);
  if (
    !record ||
    typeof record.revision !== "number" ||
    !Number.isSafeInteger(record.revision) ||
    record.revision < 0 ||
    typeof record.fingerprint !== "string" ||
    !SHA256_PATTERN.test(record.fingerprint)
  ) return null;

  return Object.freeze({
    revision: record.revision,
    fingerprint: record.fingerprint,
  });
}

function compareAlphabetically(
  left: Readonly<{ title: string; workId: string }>,
  right: Readonly<{ title: string; workId: string }>,
): number {
  return left.title.localeCompare(right.title, "es", { sensitivity: "base" }) ||
    left.workId.localeCompare(right.workId);
}

function freezeSorted<T extends Readonly<{ title: string; workId: string }>>(
  items: readonly T[],
): readonly T[] {
  return Object.freeze([...items].sort(compareAlphabetically));
}

function unavailable(
  reason: Extract<HoidReadingCatalogueOverview, { status: "unavailable" }>["reason"],
): HoidReadingCatalogueOverview {
  return Object.freeze({ status: "unavailable", reason });
}

/**
 * Builds a metadata-only overview that separates resuming an existing work
 * from manually discovering a work that has not been started.
 *
 * The alphabetical discovery list is deliberately not a reading order and
 * does not claim that any cross-work route is editorially recommended.
 * Every displayed chapter boundary comes from the current validated cursor
 * and its exact edition manifest. No narrative claims, prerequisites,
 * evidence identifiers, EPUB locators or provider payloads are returned.
 */
export function buildHoidReadingCatalogueOverview(
  progressSnapshotInput: unknown,
  progressScopeInput: unknown,
): HoidReadingCatalogueOverview {
  const progressValidation = validateHoidCursorProgressSnapshot(progressSnapshotInput);
  if (progressValidation.status !== "valid") return unavailable("invalid-progress");

  const expectedScope = canonicalScope(progressScopeInput);
  if (!expectedScope) return unavailable("invalid-scope");

  const projection = projectHoidCursorProgressSnapshot(progressValidation.snapshot);
  if (projection.status !== "ready") return unavailable("invalid-progress");

  const actualFingerprint = fingerprintHoidCursorProgressProjection(projection);
  if (
    expectedScope.revision !== projection.revision ||
    expectedScope.fingerprint !== actualFingerprint
  ) return unavailable("stale-progress");

  const positions = new Map<string, HoidCursorProgressPosition>(
    progressValidation.snapshot.positions.map(position => [position.bookId, position] as const),
  );
  const inProgress: HoidReadingCatalogueInProgressItem[] = [];
  const completed: HoidReadingCatalogueCompletedItem[] = [];
  const trackableUnstarted: HoidReadingCatalogueTrackableUnstartedItem[] = [];
  const trackingUnavailable: HoidReadingCatalogueUntrackedItem[] = [];

  for (const work of HOID_SOURCE_BIBLIOGRAPHY) {
    const position = positions.get(work.id);
    if (position) {
      const boundary = projectHoidCursorPositionToBoundary(position);
      if (!boundary) return unavailable("manifest-inconsistent");

      if (boundary.boundary.kind === "completed") {
        completed.push(Object.freeze({
          kind: "completed",
          workId: work.id,
          title: work.title,
        }));
        continue;
      }

      if (!("cursor" in position)) return unavailable("manifest-inconsistent");
      const manifestResult = getHoidReadingManifest(work.id);
      if (manifestResult.status !== "ready") return unavailable("manifest-inconsistent");

      const chapterNumber = position.cursor.chapterNumber;
      const isAmbiguous = manifestResult.manifest.ambiguousChapterNumbers.includes(chapterNumber);
      const completedThroughChapter = boundary.boundary.completedThroughChapter;
      inProgress.push(Object.freeze({
        kind: "in-progress",
        workId: work.id,
        title: work.title,
        currentPosition: isAmbiguous
          ? Object.freeze({
              kind: "exact-unit" as const,
              chapterNumber,
              ordinal: position.cursor.ordinal,
              completedThroughChapter,
            })
          : Object.freeze({
              kind: "numbered-chapter" as const,
              chapterNumber,
              completedThroughChapter,
            }),
        trackingCoverage: manifestResult.manifest.coverage,
      }));
      continue;
    }

    const manifestResult = getHoidReadingManifest(work.id);
    if (manifestResult.status === "ready") {
      trackableUnstarted.push(Object.freeze({
        kind: "trackable-unstarted",
        workId: work.id,
        title: work.title,
        trackingCoverage: manifestResult.manifest.coverage,
        verifiedUnitCount: manifestResult.manifest.units.length,
      }));
    } else if (manifestResult.reason === "segmentation-unverified") {
      trackingUnavailable.push(Object.freeze({
        kind: "tracking-unavailable",
        workId: work.id,
        title: work.title,
        reason: "segmentation-unverified",
      }));
    } else {
      return unavailable("manifest-inconsistent");
    }
  }

  const sortedInProgress = freezeSorted(inProgress);
  const sortedCompleted = freezeSorted(completed);
  const sortedTrackableUnstarted = freezeSorted(trackableUnstarted);
  const sortedUntracked = freezeSorted(trackingUnavailable);

  return Object.freeze({
    status: "ready",
    progressRevision: projection.revision,
    totalWorkCount: HOID_SOURCE_BIBLIOGRAPHY.length,
    counts: Object.freeze({
      inProgress: sortedInProgress.length,
      completed: sortedCompleted.length,
      trackableUnstarted: sortedTrackableUnstarted.length,
      trackingUnavailable: sortedUntracked.length,
    }),
    inProgress: sortedInProgress,
    completed: sortedCompleted,
    trackableUnstarted: sortedTrackableUnstarted,
    trackingUnavailable: sortedUntracked,
  });
}
