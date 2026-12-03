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

/** Compare two section IDs by resolving both against the same validated manifest.
 * Callers cannot supply ordinals, so forged coordinates cannot lower a spoiler ceiling.
 */
export function compareReadingSections(
  manifestInput: unknown,
  aSectionId: unknown,
  bSectionId: unknown,
): CoordinateComparison {
  const manifest = snapshotManifest(manifestInput);
  if (!manifest || !validId(aSectionId) || !validId(bSectionId)) return "incomparable";
  const a = manifest.sections.find(s => s.sectionId === aSectionId);
  const b = manifest.sections.find(s => s.sectionId === bSectionId);
  if (!a || !b) return "incomparable";
  return a.ordinal <= b.ordinal ? "same-or-before" : "after";
}
/**
 * Compare a batch of evidence sections against one progress section.
 * The manifest is snapshotted exactly once so every result shares one canonical ordering.
 */
export type ProgressBatchComparison =
  | Readonly<{ status: "compared"; comparisons: readonly CoordinateComparison[] }>
  | Readonly<{ status: "invalid-input" | "invalid-manifest" }>;

function snapshotIdArray(value: unknown): string[] | null {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    const length = value.length;
    if (!Number.isSafeInteger(length) || length < 1 || keys.length !== length + 1) return null;
    const out: string[] = [];
    for (let i = 0; i < length; i++) {
      const d = Object.getOwnPropertyDescriptor(value, String(i));
      if (!d || !d.enumerable || !("value" in d) || !validId(d.value)) return null;
      out.push(d.value);
    }
    const ld = Object.getOwnPropertyDescriptor(value, "length");
    if (!ld || !("value" in ld) || ld.value !== length) return null;
    return out;
  } catch {
    return null;
  }
}

/** Resolve every evidence section and the reader's progress against one manifest snapshot.
 * Invalid batch structure rejects the whole batch; unknown section IDs are incomparable.
 */
export function compareEvidenceSectionsToProgress(
  manifestInput: unknown,
  evidenceSectionIdsInput: unknown,
  progressSectionIdInput: unknown,
): ProgressBatchComparison {
  const manifest = snapshotManifest(manifestInput);
  if (!manifest) return Object.freeze({ status: "invalid-manifest" });
  if (!validId(progressSectionIdInput)) return Object.freeze({ status: "invalid-input" });
  const evidenceIds = snapshotIdArray(evidenceSectionIdsInput);
  if (!evidenceIds || new Set(evidenceIds).size !== evidenceIds.length) {
    return Object.freeze({ status: "invalid-input" });
  }
  const progress = manifest.sections.find(s => s.sectionId === progressSectionIdInput);
  if (!progress) {
    return Object.freeze({ status: "compared", comparisons: Object.freeze(evidenceIds.map(() => "incomparable" as const)) });
  }
  const comparisons = evidenceIds.map(id => {
    const evidence = manifest.sections.find(s => s.sectionId === id);
    if (!evidence) return "incomparable" as const;
    return evidence.ordinal <= progress.ordinal ? "same-or-before" as const : "after" as const;
  });
  return Object.freeze({ status: "compared", comparisons: Object.freeze(comparisons) });
}
