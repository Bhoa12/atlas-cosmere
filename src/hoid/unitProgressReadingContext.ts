import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { getHoidReadingManifest } from "./readingManifest";
import {
  validateHoidUnitProgressCursor,
} from "./unitProgressCursor";
import {
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressPosition,
} from "./unitProgressLedger";
import { sha256Hex } from "./sha256";

export type HoidUnitProgressReadingPosition =
  | Readonly<{
      bookId: string;
      title: string;
      status: "in-progress";
      currentUnit: Readonly<{
        unitId: string;
        ordinal: number;
        chapterNumber: number;
        chapterLabelAmbiguous: boolean;
      }>;
      /** Exact completed prefix; never includes the currently open unit. */
      completedThroughOrdinal: number | null;
      /** Numeric compatibility watermark, null when duplicate labels make it unsafe. */
      completedThroughChapter: number | null;
      /** The currently open unit remains the next locked narrative boundary. */
      nextLockedUnitOrdinal: number;
      manifestCoverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter";
      order?: number;
    }>
  | Readonly<{
      bookId: string;
      title: string;
      status: "completed";
      completedThrough: "entire-work";
      order?: number;
    }>;

export type HoidUnitProgressReadingContext = Readonly<{
  schemaVersion: 1;
  kind: "unit-progress-reading-context";
  revision: number;
  progressFingerprint: string;
  updatedAt: string | null;
  positions: readonly HoidUnitProgressReadingPosition[];
  startedCount: number;
  inProgressCount: number;
  completedCount: number;
  trackableWorkCount: number;
  trackableUnstartedCount: number;
  untrackedWorkCount: number;
  catalogSize: number;
  unitScope: "verified-numbered-chapters-only";
}>;

export type HoidUnitProgressReadingContextResult =
  | Readonly<{ status: "ready"; context: HoidUnitProgressReadingContext }>
  | Readonly<{ status: "unavailable"; reason: "invalid-progress" }>;

const TITLES = new Map(HOID_SOURCE_BIBLIOGRAPHY.map(work => [work.id, work.title] as const));

function positionOrder(position: HoidUnitProgressPosition): number {
  return position.order ?? Number.MAX_SAFE_INTEGER;
}

function projectPosition(
  position: HoidUnitProgressPosition,
): HoidUnitProgressReadingPosition | null {
  const title = TITLES.get(position.bookId);
  if (!title) return null;

  if ("completed" in position) {
    if (position.completed !== true) return null;
    return Object.freeze({
      bookId: position.bookId,
      title,
      status: "completed" as const,
      completedThrough: "entire-work" as const,
      ...(position.order === undefined ? {} : { order: position.order }),
    });
  }

  const cursor = validateHoidUnitProgressCursor(position.cursor);
  const manifest = getHoidReadingManifest(position.bookId);
  if (
    cursor.status !== "valid" ||
    cursor.cursor.reference.bookId !== position.bookId ||
    manifest.status !== "ready" ||
    manifest.manifest.bookId !== position.bookId
  ) return null;

  const reference = cursor.cursor.reference;
  const unit = manifest.manifest.units.find(candidate =>
    candidate.id === reference.unitId &&
    candidate.ordinal === reference.ordinal &&
    candidate.chapterNumber === reference.chapterNumber
  );
  if (!unit) return null;

  return Object.freeze({
    bookId: position.bookId,
    title,
    status: "in-progress" as const,
    currentUnit: Object.freeze({
      unitId: reference.unitId,
      ordinal: reference.ordinal,
      chapterNumber: reference.chapterNumber,
      chapterLabelAmbiguous: reference.labelAmbiguous,
    }),
    completedThroughOrdinal: cursor.boundary.completedThroughOrdinal,
    completedThroughChapter: cursor.boundary.legacyReadingPosition?.chapter ?? null,
    nextLockedUnitOrdinal: reference.ordinal,
    manifestCoverage: manifest.manifest.coverage,
    ...(position.order === undefined ? {} : { order: position.order }),
  });
}

/**
 * Project the authoritative v3 exact-unit progress ledger into local,
 * metadata-only reading context. The exact ordinal/unit identity is retained
 * even when a visible chapter number is duplicated.
 *
 * The current unit is never treated as completed: its ordinal is the next
 * locked boundary, while completedThroughOrdinal describes only its prefix.
 * Numeric chapter compatibility is exposed only when the cursor validator
 * can prove that the completed prefix maps to an unambiguous numeric sequence.
 *
 * This projection does not read EPUB content, create summaries, mutate
 * progress, authorize evidence, or unlock narrative claims.
 */
export function buildHoidUnitProgressReadingContext(
  value: unknown,
): HoidUnitProgressReadingContextResult {
  const validation = validateHoidUnitProgressSnapshot(value);
  if (validation.status !== "valid") {
    return Object.freeze({ status: "unavailable", reason: "invalid-progress" });
  }

  const projected: HoidUnitProgressReadingPosition[] = [];
  for (const position of validation.snapshot.positions) {
    const item = projectPosition(position);
    if (!item) return Object.freeze({ status: "unavailable", reason: "invalid-progress" });
    projected.push(item);
  }

  projected.sort((left, right) =>
    (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER) ||
    left.bookId.localeCompare(right.bookId)
  );

  const positions = Object.freeze(projected);
  const started = new Set(positions.map(position => position.bookId));
  const trackableWorkIds = HOID_SOURCE_BIBLIOGRAPHY
    .filter(work => getHoidReadingManifest(work.id).status === "ready")
    .map(work => work.id);
  const trackableStartedCount = trackableWorkIds.filter(bookId => started.has(bookId)).length;
  const inProgressCount = positions.filter(position => position.status === "in-progress").length;
  const completedCount = positions.length - inProgressCount;

  return Object.freeze({
    status: "ready",
    context: Object.freeze({
      schemaVersion: 1,
      kind: "unit-progress-reading-context",
      revision: validation.snapshot.revision,
      progressFingerprint: sha256Hex(JSON.stringify(validation.snapshot)),
      updatedAt: validation.snapshot.updatedAt,
      positions,
      startedCount: positions.length,
      inProgressCount,
      completedCount,
      trackableWorkCount: trackableWorkIds.length,
      trackableUnstartedCount: trackableWorkIds.length - trackableStartedCount,
      untrackedWorkCount: HOID_SOURCE_BIBLIOGRAPHY.length - trackableWorkIds.length,
      catalogSize: HOID_SOURCE_BIBLIOGRAPHY.length,
      unitScope: "verified-numbered-chapters-only",
    }),
  });
}
