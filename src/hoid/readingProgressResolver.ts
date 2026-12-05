export interface ReadingUnit {
  unitId: string;
  label: string;
  ordinal: number;
}

export interface ReadingManifest {
  workId: string;
  editionId: string;
  revision: string;
  units: readonly ReadingUnit[];
}

export interface ProgressRequest {
  workId: string;
  editionId: string;
  revision: string;
  chapterLabel: string;
}

export type ProgressResolution =
  | { status: "resolved"; workId: string; editionId: string; revision: string; unitId: string; ordinal: number }
  | { status: "unresolved"; reason: "invalid-input" | "scope-mismatch" | "manifest-invalid" | "chapter-not-found" | "ambiguous-chapter" };

/**
 * Resolve a reader-supplied chapter label against a trusted, edition-specific manifest.
 * Fail closed: no ordinal is inferred from the label and no provider-supplied ordinal is accepted.
 */
export function resolveReadingProgress(
  request: ProgressRequest,
  manifest: ReadingManifest,
): ProgressResolution {
  try {
    const { workId, editionId, revision, chapterLabel } = request;
    if (![workId, editionId, revision, chapterLabel].every(
      value => typeof value === "string" && value.trim().length > 0,
    )) return { status: "unresolved", reason: "invalid-input" };

    if (manifest.workId !== workId || manifest.editionId !== editionId || manifest.revision !== revision) {
      return { status: "unresolved", reason: "scope-mismatch" };
    }
    if (!Array.isArray(manifest.units) || manifest.units.length === 0) {
      return { status: "unresolved", reason: "manifest-invalid" };
    }

    const seenIds = new Set<string>();
    const seenOrdinals = new Set<number>();
    for (const unit of manifest.units) {
      if (!unit || typeof unit.unitId !== "string" || !unit.unitId.trim()
        || typeof unit.label !== "string" || !unit.label.trim()
        || !Number.isSafeInteger(unit.ordinal) || unit.ordinal < 0
        || seenIds.has(unit.unitId) || seenOrdinals.has(unit.ordinal)) {
        return { status: "unresolved", reason: "manifest-invalid" };
      }
      seenIds.add(unit.unitId);
      seenOrdinals.add(unit.ordinal);
    }

    const matches = manifest.units.filter(unit => unit.label === chapterLabel);
    if (matches.length === 0) return { status: "unresolved", reason: "chapter-not-found" };
    if (matches.length !== 1) return { status: "unresolved", reason: "ambiguous-chapter" };

    const unit = matches[0];
    return {
      status: "resolved",
      workId,
      editionId,
      revision,
      unitId: unit.unitId,
      ordinal: unit.ordinal,
    };
  } catch {
    return { status: "unresolved", reason: "invalid-input" };
  }
}
