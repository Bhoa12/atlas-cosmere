import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { getHoidReadingManifest } from "./readingManifest";
import { sha256Hex } from "./sha256";
import {
  validateHoidUnitProgressCursor,
} from "./unitProgressCursor";
import {
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressPosition,
  type HoidUnitProgressSnapshot,
} from "./unitProgressLedger";

/**
 * Exact-unit reader focus for the v3 ledger.
 *
 * Unlike the legacy numeric focus, this projection retains both the visible
 * chapter label and its exact ordinal. That distinction is essential when an
 * edition contains repeated chapter numbers. The projection is descriptive
 * metadata only: it never authorizes claims or unlocks evidence.
 */
export type HoidExactUnitReadingFocus = Readonly<{
  schemaVersion: 1;
  kind: "exact-unit-reader-focus";
  bookId: string;
  title: string;
  editionId: string;
  manifestId: string;
  manifestCoverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter";
  numberedUnitCount: number;
  status: "in-progress" | "completed";
  currentUnit: Readonly<{
    chapterNumber: number;
    ordinal: number;
    labelAmbiguous: boolean;
  }> | null;
  completedThroughOrdinal: number | null;
  /** Null when the exact completed prefix cannot be represented as a safe numeric chapter boundary. */
  completedThroughChapter: number | null;
  completedThroughEntireWork: boolean;
  progressRevision: number;
  progressFingerprint: string;
  authorizationEffect: "none";
}>;

export type HoidExactUnitReadingFocusChoice = Readonly<{
  bookId: string;
  title: string;
  status: "in-progress" | "completed";
  currentChapter: number | null;
  currentOrdinal: number | null;
  chapterLabelAmbiguous: boolean;
  completedThroughOrdinal: number | null;
  chapterTracking: "verified" | "partial";
}>;

export type HoidExactUnitReadingFocusResolution =
  | Readonly<{ status: "ready"; focus: HoidExactUnitReadingFocus }>
  | Readonly<{
      status: "selection-required";
      reason: "multiple-active-works";
      choices: readonly HoidExactUnitReadingFocusChoice[];
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-request"
        | "invalid-progress"
        | "no-active-work"
        | "selected-work-not-active"
        | "chapter-structure-unavailable";
    }>;

export type HoidExactUnitReadingFocusValidation =
  | Readonly<{ status: "valid"; focus: HoidExactUnitReadingFocus }>
  | Readonly<{
      status: "stale";
      reason: "progress-changed" | "work-no-longer-active" | "edition-changed" | "focus-changed";
    }>
  | Readonly<{ status: "invalid"; reason: "invalid-focus" | "invalid-progress" }>;

const BOOKS = new Map(HOID_SOURCE_BIBLIOGRAPHY.map(work => [work.id, work.title] as const));
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const REQUEST_KEYS = ["progress", "selectedBookId"] as const;
const FOCUS_KEYS = [
  "schemaVersion",
  "kind",
  "bookId",
  "title",
  "editionId",
  "manifestId",
  "manifestCoverage",
  "numberedUnitCount",
  "status",
  "currentUnit",
  "completedThroughOrdinal",
  "completedThroughChapter",
  "completedThroughEntireWork",
  "progressRevision",
  "progressFingerprint",
  "authorizationEffect",
] as const;

function exactDataRecord(
  value: unknown,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowedKeys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    for (const key of requiredKeys) {
      if (!Object.prototype.hasOwnProperty.call(result, key)) return null;
    }
    return result;
  } catch {
    return null;
  }
}

function canonicalRequest(value: unknown): Readonly<{
  progress: unknown;
  selectedBookId?: string;
}> | null {
  const record = exactDataRecord(value, REQUEST_KEYS, ["progress"]);
  if (!record) return null;
  if (Object.prototype.hasOwnProperty.call(record, "selectedBookId")) {
    const selectedBookId = record.selectedBookId;
    if (typeof selectedBookId !== "string" ||
        selectedBookId.length === 0 ||
        selectedBookId !== selectedBookId.trim() ||
        !BOOKS.has(selectedBookId)) return null;
    return Object.freeze({ progress: record.progress, selectedBookId });
  }
  return Object.freeze({ progress: record.progress });
}

function progressIdentity(snapshot: HoidUnitProgressSnapshot) {
  return Object.freeze({
    revision: snapshot.revision,
    fingerprint: sha256Hex(JSON.stringify(snapshot)),
  });
}

function focusForPosition(
  position: HoidUnitProgressPosition,
  snapshot: HoidUnitProgressSnapshot,
): HoidExactUnitReadingFocus | null {
  const title = BOOKS.get(position.bookId);
  const manifestResult = getHoidReadingManifest(position.bookId);
  if (!title || manifestResult.status !== "ready" || manifestResult.manifest.units.length === 0) {
    return null;
  }

  const identity = progressIdentity(snapshot);
  const manifest = manifestResult.manifest;
  if ("completed" in position) {
    if (position.completed !== true) return null;
    return Object.freeze({
      schemaVersion: 1,
      kind: "exact-unit-reader-focus",
      bookId: position.bookId,
      title,
      editionId: manifest.editionId,
      manifestId: manifest.manifestId,
      manifestCoverage: manifest.coverage,
      numberedUnitCount: manifest.units.length,
      status: "completed",
      currentUnit: null,
      completedThroughOrdinal: null,
      completedThroughChapter: null,
      completedThroughEntireWork: true,
      progressRevision: identity.revision,
      progressFingerprint: identity.fingerprint,
      authorizationEffect: "none",
    });
  }

  const cursorResult = validateHoidUnitProgressCursor(position.cursor);
  if (cursorResult.status !== "valid" ||
      cursorResult.cursor.reference.bookId !== position.bookId) return null;

  const boundary = cursorResult.boundary;
  const manifestUnit = manifest.units.find(unit =>
    unit.id === boundary.currentUnitId &&
    unit.ordinal === boundary.currentOrdinal &&
    unit.chapterNumber === boundary.currentChapterNumber
  );
  if (!manifestUnit) return null;

  return Object.freeze({
    schemaVersion: 1,
    kind: "exact-unit-reader-focus",
    bookId: position.bookId,
    title,
    editionId: manifest.editionId,
    manifestId: manifest.manifestId,
    manifestCoverage: manifest.coverage,
    numberedUnitCount: manifest.units.length,
    status: "in-progress",
    currentUnit: Object.freeze({
      chapterNumber: boundary.currentChapterNumber,
      ordinal: boundary.currentOrdinal,
      labelAmbiguous: manifest.ambiguousChapterNumbers.includes(boundary.currentChapterNumber),
    }),
    completedThroughOrdinal: boundary.completedThroughOrdinal,
    completedThroughChapter: boundary.legacyReadingPosition?.chapter ?? null,
    completedThroughEntireWork: false,
    progressRevision: identity.revision,
    progressFingerprint: identity.fingerprint,
    authorizationEffect: "none",
  });
}

function choiceForPosition(
  position: HoidUnitProgressPosition,
  snapshot: HoidUnitProgressSnapshot,
): HoidExactUnitReadingFocusChoice | null {
  const focus = focusForPosition(position, snapshot);
  if (!focus) return null;
  return Object.freeze({
    bookId: focus.bookId,
    title: focus.title,
    status: focus.status,
    currentChapter: focus.currentUnit?.chapterNumber ?? null,
    currentOrdinal: focus.currentUnit?.ordinal ?? null,
    chapterLabelAmbiguous: focus.currentUnit?.labelAmbiguous ?? false,
    completedThroughOrdinal: focus.completedThroughOrdinal,
    chapterTracking: focus.manifestCoverage === "verified-numeric-chapters" ? "verified" : "partial",
  });
}

/** Resolve one exact active work; multiple active works always require a choice. */
export function resolveHoidExactUnitReadingFocus(input: unknown): HoidExactUnitReadingFocusResolution {
  const request = canonicalRequest(input);
  if (!request) return Object.freeze({ status: "unavailable", reason: "invalid-request" });

  const validation = validateHoidUnitProgressSnapshot(request.progress);
  if (validation.status !== "valid") {
    return Object.freeze({ status: "unavailable", reason: "invalid-progress" });
  }
  const snapshot = validation.snapshot;
  if (snapshot.positions.length === 0) {
    return Object.freeze({ status: "unavailable", reason: "no-active-work" });
  }

  if (request.selectedBookId !== undefined) {
    const selected = snapshot.positions.find(position => position.bookId === request.selectedBookId);
    if (!selected) {
      return Object.freeze({ status: "unavailable", reason: "selected-work-not-active" });
    }
    const focus = focusForPosition(selected, snapshot);
    return focus
      ? Object.freeze({ status: "ready", focus })
      : Object.freeze({ status: "unavailable", reason: "chapter-structure-unavailable" });
  }

  if (snapshot.positions.length > 1) {
    const choices = snapshot.positions.map(position => choiceForPosition(position, snapshot));
    if (choices.some(choice => choice === null)) {
      return Object.freeze({ status: "unavailable", reason: "chapter-structure-unavailable" });
    }
    return Object.freeze({
      status: "selection-required",
      reason: "multiple-active-works",
      choices: Object.freeze(choices as HoidExactUnitReadingFocusChoice[]),
    });
  }

  const focus = focusForPosition(snapshot.positions[0], snapshot);
  return focus
    ? Object.freeze({ status: "ready", focus })
    : Object.freeze({ status: "unavailable", reason: "chapter-structure-unavailable" });
}

function canonicalFocus(value: unknown): HoidExactUnitReadingFocus | null {
  const record = exactDataRecord(value, FOCUS_KEYS, FOCUS_KEYS);
  if (!record ||
      record.schemaVersion !== 1 ||
      record.kind !== "exact-unit-reader-focus" ||
      typeof record.bookId !== "string" ||
      !BOOKS.has(record.bookId) ||
      typeof record.title !== "string" ||
      typeof record.editionId !== "string" ||
      record.editionId.length === 0 ||
      typeof record.manifestId !== "string" ||
      record.manifestId.length === 0 ||
      (record.manifestCoverage !== "verified-numeric-chapters" &&
       record.manifestCoverage !== "partial-before-ambiguous-chapter") ||
      typeof record.numberedUnitCount !== "number" ||
      !Number.isSafeInteger(record.numberedUnitCount) ||
      record.numberedUnitCount < 1 ||
      (record.status !== "in-progress" && record.status !== "completed") ||
      (record.completedThroughOrdinal !== null &&
       (typeof record.completedThroughOrdinal !== "number" ||
        !Number.isSafeInteger(record.completedThroughOrdinal) ||
        record.completedThroughOrdinal < 1)) ||
      (record.completedThroughChapter !== null &&
       (typeof record.completedThroughChapter !== "number" ||
        !Number.isSafeInteger(record.completedThroughChapter) ||
        record.completedThroughChapter < 1)) ||
      typeof record.completedThroughEntireWork !== "boolean" ||
      typeof record.progressRevision !== "number" ||
      !Number.isSafeInteger(record.progressRevision) ||
      record.progressRevision < 0 ||
      typeof record.progressFingerprint !== "string" ||
      !SHA256_PATTERN.test(record.progressFingerprint) ||
      record.authorizationEffect !== "none") return null;

  let currentUnit: HoidExactUnitReadingFocus["currentUnit"];
  if (record.currentUnit === null) {
    currentUnit = null;
  } else {
    const unit = exactDataRecord(
      record.currentUnit,
      ["chapterNumber", "ordinal", "labelAmbiguous"],
      ["chapterNumber", "ordinal", "labelAmbiguous"],
    );
    if (!unit ||
        typeof unit.chapterNumber !== "number" ||
        !Number.isSafeInteger(unit.chapterNumber) ||
        unit.chapterNumber < 1 ||
        typeof unit.ordinal !== "number" ||
        !Number.isSafeInteger(unit.ordinal) ||
        unit.ordinal < 1 ||
        unit.ordinal > record.numberedUnitCount ||
        typeof unit.labelAmbiguous !== "boolean") return null;
    currentUnit = Object.freeze({
      chapterNumber: unit.chapterNumber,
      ordinal: unit.ordinal,
      labelAmbiguous: unit.labelAmbiguous,
    });
  }

  if (record.status === "completed") {
    if (currentUnit !== null ||
        record.completedThroughOrdinal !== null ||
        record.completedThroughChapter !== null ||
        record.completedThroughEntireWork !== true) return null;
  } else {
    if (currentUnit === null ||
        record.completedThroughEntireWork !== false ||
        record.completedThroughOrdinal !== (currentUnit.ordinal > 1 ? currentUnit.ordinal - 1 : null)) {
      return null;
    }
  }

  return Object.freeze({
    schemaVersion: 1,
    kind: "exact-unit-reader-focus",
    bookId: record.bookId,
    title: record.title,
    editionId: record.editionId,
    manifestId: record.manifestId,
    manifestCoverage: record.manifestCoverage,
    numberedUnitCount: record.numberedUnitCount,
    status: record.status,
    currentUnit,
    completedThroughOrdinal: record.completedThroughOrdinal,
    completedThroughChapter: record.completedThroughChapter,
    completedThroughEntireWork: record.completedThroughEntireWork,
    progressRevision: record.progressRevision,
    progressFingerprint: record.progressFingerprint,
    authorizationEffect: "none",
  });
}

function sameFocus(left: HoidExactUnitReadingFocus, right: HoidExactUnitReadingFocus): boolean {
  return FOCUS_KEYS.every(key => {
    if (key === "currentUnit") {
      const a = left.currentUnit;
      const b = right.currentUnit;
      return a === null || b === null
        ? a === b
        : a.chapterNumber === b.chapterNumber &&
          a.ordinal === b.ordinal &&
          a.labelAmbiguous === b.labelAmbiguous;
    }
    return left[key as keyof HoidExactUnitReadingFocus] ===
      right[key as keyof HoidExactUnitReadingFocus];
  });
}

/** Revalidate the exact edition, unit ordinal and progress identity before reuse. */
export function validateHoidExactUnitReadingFocus(
  focusInput: unknown,
  progressInput: unknown,
): HoidExactUnitReadingFocusValidation {
  const focus = canonicalFocus(focusInput);
  if (!focus) return Object.freeze({ status: "invalid", reason: "invalid-focus" });

  const validation = validateHoidUnitProgressSnapshot(progressInput);
  if (validation.status !== "valid") {
    return Object.freeze({ status: "invalid", reason: "invalid-progress" });
  }
  const snapshot = validation.snapshot;
  const resolved = resolveHoidExactUnitReadingFocus({
    progress: snapshot,
    selectedBookId: focus.bookId,
  });
  if (resolved.status !== "ready") {
    return Object.freeze({
      status: "stale",
      reason: resolved.status === "unavailable" &&
        (resolved.reason === "selected-work-not-active" || resolved.reason === "no-active-work")
        ? "work-no-longer-active"
        : "edition-changed",
    });
  }

  const identity = progressIdentity(snapshot);
  if (focus.progressRevision !== identity.revision ||
      focus.progressFingerprint !== identity.fingerprint) {
    return Object.freeze({ status: "stale", reason: "progress-changed" });
  }

  if (focus.editionId !== resolved.focus.editionId ||
      focus.manifestId !== resolved.focus.manifestId) {
    return Object.freeze({ status: "stale", reason: "edition-changed" });
  }
  return sameFocus(focus, resolved.focus)
    ? Object.freeze({ status: "valid", focus })
    : Object.freeze({ status: "stale", reason: "focus-changed" });
}
