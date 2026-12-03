/**
 * Provider-neutral spoiler policy for Hoid IA.
 *
 * This module only decides whether evidence coordinates are within a reader's
 * declared progress. It does not establish source access, semantic support,
 * or truth; those checks belong to separate trusted services.
 */

export type CanonicalWork = Readonly<{
  workId: string;
  manifestRevision: string;
  /** Canonical section IDs in reading order for this exact edition/manifest. */
  sectionIds: readonly string[];
}>;

export type ReaderProgress = Readonly<{
  workId: string;
  manifestRevision: string;
  /** Last section the reader has completed, inclusive. */
  completedThroughSectionId: string;
}>;

export type EvidenceCoordinate = Readonly<{
  workId: string;
  manifestRevision: string;
  sectionId: string;
}>;

export type SpoilerDecision =
  | Readonly<{ allowed: true }>
  | Readonly<{ allowed: false; reason:
      | "unknown-work"
      | "missing-progress"
      | "manifest-mismatch"
      | "unknown-section"
      | "after-progress"
    }>;

/**
 * Fail closed for unknown or mismatched coordinates.
 * Work ordinals are never compared across works.
 */
export function evaluateEvidenceCoordinate(
  evidence: EvidenceCoordinate,
  works: readonly CanonicalWork[],
  progress: readonly ReaderProgress[],
): SpoilerDecision {
  const work = works.find((item) => item.workId === evidence.workId);
  if (!work) return { allowed: false, reason: "unknown-work" };

  if (work.manifestRevision !== evidence.manifestRevision) {
    return { allowed: false, reason: "manifest-mismatch" };
  }

  const evidenceOrdinal = work.sectionIds.indexOf(evidence.sectionId);
  if (evidenceOrdinal < 0) {
    return { allowed: false, reason: "unknown-section" };
  }

  const reader = progress.find((item) => item.workId === evidence.workId);
  if (!reader) return { allowed: false, reason: "missing-progress" };

  if (reader.manifestRevision !== work.manifestRevision) {
    return { allowed: false, reason: "manifest-mismatch" };
  }

  const completedOrdinal = work.sectionIds.indexOf(reader.completedThroughSectionId);
  if (completedOrdinal < 0) {
    return { allowed: false, reason: "unknown-section" };
  }

  return evidenceOrdinal <= completedOrdinal
    ? { allowed: true }
    : { allowed: false, reason: "after-progress" };
}
