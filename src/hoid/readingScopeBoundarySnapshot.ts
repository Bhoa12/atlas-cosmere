import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import {
  canonicalizeHoidAnswerBookScope,
  type HoidAnswerBookScope,
} from "./answerScope";
import {
  validateHoidCursorProgressSnapshot,
  type HoidCursorProgressPosition,
} from "./cursorProgressLedger";
import { projectHoidCursorPositionToBoundary } from "./readingBoundary";
import { getHoidReadingManifest } from "./readingManifest";
import { projectHoidCursorProgressSnapshot } from "./cursorEvidenceRuntime";
import { fingerprintHoidCursorProgressProjection } from "./cursorProgressFingerprint";

export type HoidReadingScopeBoundaryWork = Readonly<{
  bookId: string;
  title: string;
  status: "in-progress" | "completed";
  currentChapter: number | null;
  completedThroughChapter: number | null;
  completedThroughEntireWork: boolean;
  verifiedChapterCount: number;
  trackingCoverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter";
}>;

export type HoidReadingScopeBoundarySnapshot =
  | Readonly<{
      status: "ready";
      schemaVersion: 1;
      kind: "reading-scope-boundaries";
      scope: HoidAnswerBookScope;
      progressRevision: number;
      progressFingerprint: string;
      works: readonly HoidReadingScopeBoundaryWork[];
      /** Descriptive UI metadata only; never grants evidence access. */
      authorizationEffect: "none";
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-progress"
        | "invalid-scope"
        | "work-not-active"
        | "chapter-structure-unavailable"
        | "manifest-inconsistent";
    }>;

const TITLES = new Map(HOID_SOURCE_BIBLIOGRAPHY.map(work => [work.id, work.title] as const));

function verifiedChapterCount(
  manifest: Extract<ReturnType<typeof getHoidReadingManifest>, { status: "ready" }>["manifest"],
): number {
  if (manifest.coverage === "verified-numeric-chapters") return manifest.units.length;
  if (manifest.ambiguousChapterNumbers.length === 0) return 0;
  return Math.max(0, Math.min(...manifest.ambiguousChapterNumbers) - 1);
}

function unavailable(
  reason: Extract<HoidReadingScopeBoundarySnapshot, { status: "unavailable" }>["reason"],
): HoidReadingScopeBoundarySnapshot {
  return Object.freeze({ status: "unavailable", reason });
}

function projectWorkBoundary(
  position: HoidCursorProgressPosition,
): HoidReadingScopeBoundaryWork | null {
  const title = TITLES.get(position.bookId);
  const manifestResult = getHoidReadingManifest(position.bookId);
  const boundaryProjection = projectHoidCursorPositionToBoundary(position);
  if (!title || manifestResult.status !== "ready" || !boundaryProjection) return null;

  const manifest = manifestResult.manifest;
  const safeChapterCount = verifiedChapterCount(manifest);
  if (safeChapterCount < 1) return null;

  if (boundaryProjection.boundary.kind === "completed") {
    return Object.freeze({
      bookId: position.bookId,
      title,
      status: "completed",
      currentChapter: null,
      completedThroughChapter: null,
      completedThroughEntireWork: true,
      verifiedChapterCount: safeChapterCount,
      trackingCoverage: manifest.coverage,
    });
  }

  if (!("cursor" in position)) return null;
  const cursor = position.cursor;
  const currentChapter = boundaryProjection.boundary.currentChapter;
  const currentUnit = manifest.units.find(unit =>
    unit.id === cursor.unitId &&
    unit.ordinal === cursor.ordinal &&
    unit.chapterNumber === currentChapter,
  );
  if (
    cursor.manifestId !== manifest.manifestId ||
    currentUnit === undefined ||
    manifest.ambiguousChapterNumbers.includes(currentChapter) ||
    currentChapter > safeChapterCount
  ) return null;

  const completedThroughChapter = boundaryProjection.boundary.completedThroughChapter;
  if (
    completedThroughChapter !== (currentChapter > 1 ? currentChapter - 1 : null) ||
    (completedThroughChapter !== null && completedThroughChapter >= currentChapter)
  ) return null;

  return Object.freeze({
    bookId: position.bookId,
    title,
    status: "in-progress",
    currentChapter,
    completedThroughChapter,
    completedThroughEntireWork: false,
    verifiedChapterCount: safeChapterCount,
    trackingCoverage: manifest.coverage,
  });
}

/**
 * Builds an independent, edition-bound reading ceiling for each explicitly
 * selected work. Every selected work must have its own active, valid cursor or
 * explicit completion record. No chapter boundary is borrowed across books.
 *
 * The result is display metadata only. It is not a permission, evidence scope,
 * provider payload, narrative summary or substitute for exact-unit checks.
 */
export function buildHoidReadingScopeBoundarySnapshot(
  progressInput: unknown,
  scopeInput: unknown,
): HoidReadingScopeBoundarySnapshot {
  const validation = validateHoidCursorProgressSnapshot(progressInput);
  if (validation.status !== "valid") return unavailable("invalid-progress");

  const scope = canonicalizeHoidAnswerBookScope(scopeInput);
  if (!scope) return unavailable("invalid-scope");

  const projection = projectHoidCursorProgressSnapshot(validation.snapshot);
  if (projection.status !== "ready") return unavailable("invalid-progress");

  const positions = new Map(
    validation.snapshot.positions.map(position => [position.bookId, position] as const),
  );
  const works: HoidReadingScopeBoundaryWork[] = [];

  for (const bookId of scope.bookIds) {
    const position = positions.get(bookId);
    if (!position) return unavailable("work-not-active");

    const work = projectWorkBoundary(position);
    if (!work) {
      return getHoidReadingManifest(bookId).status === "ready"
        ? unavailable("manifest-inconsistent")
        : unavailable("chapter-structure-unavailable");
    }
    works.push(work);
  }

  return Object.freeze({
    status: "ready",
    schemaVersion: 1,
    kind: "reading-scope-boundaries",
    scope,
    progressRevision: projection.revision,
    progressFingerprint: fingerprintHoidCursorProgressProjection(projection),
    works: Object.freeze(works),
    authorizationEffect: "none",
  });
}
