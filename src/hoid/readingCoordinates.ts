/**
 * Canonical reading coordinates. Metadata only; no EPUB text or provider data.
 * All untrusted inputs are copied from own data properties before use.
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
type DataRecord = Record<string, unknown>;

/** Reject accessors, symbols, unexpected fields and exotic prototypes. */
function snapshotRecord(value: unknown, allowed: readonly string[]): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(k => typeof k !== "string" || !allowed.includes(k))) return null;
    const out: DataRecord = Object.create(null) as DataRecord;
    for (const key of keys as string[]) {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !d.enumerable || !("value" in d)) return null;
      out[key] = d.value;
    }
    return out;
  } catch {
    return null;
  }
}

/** Copy a genuine dense array of plain data records; reject accessors/extra keys/proxies. */
function snapshotArray(value: unknown): unknown[] | null {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    const length = value.length;
    if (!Number.isSafeInteger(length) || length < 1 || keys.length !== length + 1) return null;
    const out: unknown[] = [];
    for (let i = 0; i < length; i++) {
      const d = Object.getOwnPropertyDescriptor(value, String(i));
      if (!d || !d.enumerable || !("value" in d)) return null;
      out.push(d.value);
    }
    const ld = Object.getOwnPropertyDescriptor(value, "length");
    if (!ld || !("value" in ld) || ld.value !== length) return null;
    return out;
  } catch {
    return null;
  }
}

function validId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}

function snapshotManifest(value: unknown): ReadingManifest | null {
  const m = snapshotRecord(value, ["bookId", "editionId", "revision", "sections"]);
  if (!m || !validId(m.bookId) || !validId(m.editionId) || !validId(m.revision)) return null;
  const rawSections = snapshotArray(m.sections);
  if (!rawSections) return null;
  const ids = new Set<string>();
  const ordinals = new Set<number>();
  const sections: { sectionId: string; ordinal: number }[] = [];
  for (const raw of rawSections) {
    const s = snapshotRecord(raw, ["sectionId", "ordinal"]);
    if (!s || !validId(s.sectionId) || typeof s.ordinal !== "number" ||
        !Number.isSafeInteger(s.ordinal) || s.ordinal < 0 ||
        ids.has(s.sectionId) || ordinals.has(s.ordinal)) return null;
    ids.add(s.sectionId);
    ordinals.add(s.ordinal);
    sections.push(Object.freeze({ sectionId: s.sectionId, ordinal: s.ordinal }));
  }
  return Object.freeze({ bookId: m.bookId, editionId: m.editionId, revision: m.revision, sections: Object.freeze(sections) });
}

/** Resolve only an exact section identifier in a validated, edition-scoped manifest. */
export function resolveReadingCoordinate(
  manifestInput: unknown,
  requestedInput: unknown,
): CoordinateResolution {
  const manifest = snapshotManifest(manifestInput);
  if (!manifest) return Object.freeze({ status: "invalid-manifest" });
  const requested = snapshotRecord(requestedInput, ["bookId", "editionId", "manifestRevision", "sectionId"]);
  if (!requested || requested.bookId !== manifest.bookId ||
      requested.editionId !== manifest.editionId || requested.manifestRevision !== manifest.revision ||
      !validId(requested.sectionId)) return Object.freeze({ status: "scope-mismatch" });
  const matches = manifest.sections.filter(s => s.sectionId === requested.sectionId);
  if (matches.length === 0) return Object.freeze({ status: "unknown-position" });
  if (matches.length !== 1) return Object.freeze({ status: "ambiguous-position" });
  return Object.freeze({ status: "resolved", coordinate: Object.freeze({
    bookId: manifest.bookId, editionId: manifest.editionId, manifestRevision: manifest.revision,
    sectionId: matches[0].sectionId, ordinal: matches[0].ordinal,
  }) });
}

function snapshotCoordinate(value: unknown): DataRecord | null {
  const c = snapshotRecord(value, ["bookId", "editionId", "manifestRevision", "sectionId", "ordinal"]);
  if (!c || !validId(c.bookId) || !validId(c.editionId) || !validId(c.manifestRevision) ||
      !validId(c.sectionId) || typeof c.ordinal !== "number" ||
      !Number.isSafeInteger(c.ordinal) || c.ordinal < 0) return null;
  return c;
}

/** Ordinals are never compared across books, editions, or manifest revisions. */
export function compareReadingCoordinates(aInput: unknown, bInput: unknown): CoordinateComparison {
  const a = snapshotCoordinate(aInput);
  const b = snapshotCoordinate(bInput);
  if (!a || !b || a.bookId !== b.bookId || a.editionId !== b.editionId ||
      a.manifestRevision !== b.manifestRevision) return "incomparable";
  return (a.ordinal as number) <= (b.ordinal as number) ? "same-or-before" : "after";
}
