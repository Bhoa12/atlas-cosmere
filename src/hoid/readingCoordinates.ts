/**
 * Canonical reading coordinates. Pure metadata only; no EPUB text or provider data.
 * A coordinate is comparable only within the exact book/edition/manifest scope.
 */
export type ReadingManifest = Readonly<{
  bookId: string;
  editionId: string;
  revision: string;
  sections: readonly Readonly<{ sectionId: string; ordinal: number }>[];
}>;

export type ReadingCoordinate = Readonly<{
  bookId: string;
  editionId: string;
  manifestRevision: string;
  sectionId: string;
  ordinal: number;
}>;

export type CoordinateResolution =
  | Readonly<{ status: "resolved"; coordinate: ReadingCoordinate }>
  | Readonly<{ status: "unknown-position" | "ambiguous-position" | "scope-mismatch" | "invalid-manifest" }>;

export type CoordinateComparison = "same-or-before" | "after" | "incomparable";

const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u;
const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);

function validManifest(m: unknown): m is ReadingManifest {
  if (!record(m) || typeof m.bookId !== "string" || !ID.test(m.bookId) ||
      typeof m.editionId !== "string" || !ID.test(m.editionId) ||
      typeof m.revision !== "string" || !ID.test(m.revision) ||
      !Array.isArray(m.sections) || m.sections.length === 0) return false;
  const ids = new Set<string>();
  const ordinals = new Set<number>();
  for (const section of m.sections) {
    if (!record(section) || typeof section.sectionId !== "string" || !ID.test(section.sectionId) ||
        typeof section.ordinal !== "number" || !Number.isSafeInteger(section.ordinal) || section.ordinal < 0 ||
        ids.has(section.sectionId) || ordinals.has(section.ordinal)) return false;
    ids.add(section.sectionId);
    ordinals.add(section.ordinal);
  }
  return true;
}

/** Resolve only an exact section identifier in a validated, edition-scoped manifest. */
export function resolveReadingCoordinate(
  manifestInput: unknown,
  requested: Readonly<{ bookId: string; editionId: string; manifestRevision: string; sectionId: string }>,
): CoordinateResolution {
  if (!validManifest(manifestInput)) return Object.freeze({ status: "invalid-manifest" });
  if (!record(requested) || requested.bookId !== manifestInput.bookId ||
      requested.editionId !== manifestInput.editionId ||
      requested.manifestRevision !== manifestInput.revision ||
      typeof requested.sectionId !== "string" || !ID.test(requested.sectionId)) {
    return Object.freeze({ status: "scope-mismatch" });
  }
  const matches = manifestInput.sections.filter(s => s.sectionId === requested.sectionId);
  if (matches.length === 0) return Object.freeze({ status: "unknown-position" });
  if (matches.length !== 1) return Object.freeze({ status: "ambiguous-position" });
  return Object.freeze({ status: "resolved", coordinate: Object.freeze({
    bookId: manifestInput.bookId,
    editionId: manifestInput.editionId,
    manifestRevision: manifestInput.revision,
    sectionId: matches[0].sectionId,
    ordinal: matches[0].ordinal,
  }) });
}

/** Ordinals are never compared across books, editions, or manifest revisions. */
export function compareReadingCoordinates(a: unknown, b: unknown): CoordinateComparison {
  if (!record(a) || !record(b) ||
      typeof a.bookId !== "string" || typeof a.editionId !== "string" ||
      typeof a.manifestRevision !== "string" || typeof a.ordinal !== "number" ||
      !Number.isSafeInteger(a.ordinal) || a.ordinal < 0 ||
      typeof b.bookId !== "string" || typeof b.editionId !== "string" ||
      typeof b.manifestRevision !== "string" || typeof b.ordinal !== "number" ||
      !Number.isSafeInteger(b.ordinal) || b.ordinal < 0 ||
      a.bookId !== b.bookId || a.editionId !== b.editionId ||
      a.manifestRevision !== b.manifestRevision) return "incomparable";
  return a.ordinal <= b.ordinal ? "same-or-before" : "after";
}
