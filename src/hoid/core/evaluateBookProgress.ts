/**
 * Book-local spoiler progress evaluation.
 *
 * Ordinals must come from a trusted, edition-specific canonical manifest.
 * This module does not authenticate manifests, retrieve source text, or establish
 * that a claim is supported; those checks belong to separate host services.
 */

export type ReadingProgress = Readonly<{
  workId: string;
  editionId: string;
  manifestRevision: string;
  completedThrough: number;
}>;

export type EvidenceCoordinate = Readonly<{
  workId: string;
  editionId: string;
  manifestRevision: string;
  sectionOrdinal: number;
}>;

export type ProgressDecision =
  | Readonly<{ allowed: true; reason: "within-completed-progress" }>
  | Readonly<{
      allowed: false;
      reason:
        | "invalid-coordinate"
        | "work-not-in-progress"
        | "edition-mismatch"
        | "manifest-mismatch"
        | "not-yet-completed";
    }>;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isOrdinal(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/**
 * Fail closed unless the evidence and progress refer to the same work,
 * edition, and manifest revision. Cross-book knowledge is never inferred
 * from a reader's progress in another work.
 */
export function evaluateBookProgress(
  progress: ReadingProgress | null | undefined,
  evidence: EvidenceCoordinate,
): ProgressDecision {
  if (
    !evidence ||
    !isNonEmptyString(evidence.workId) ||
    !isNonEmptyString(evidence.editionId) ||
    !isNonEmptyString(evidence.manifestRevision) ||
    !isOrdinal(evidence.sectionOrdinal)
  ) {
    return { allowed: false, reason: "invalid-coordinate" };
  }

  if (
    !progress ||
    !isNonEmptyString(progress.workId) ||
    !isNonEmptyString(progress.editionId) ||
    !isNonEmptyString(progress.manifestRevision) ||
    !isOrdinal(progress.completedThrough)
  ) {
    return { allowed: false, reason: "work-not-in-progress" };
  }

  if (progress.workId !== evidence.workId) {
    return { allowed: false, reason: "work-not-in-progress" };
  }

  if (progress.editionId !== evidence.editionId) {
    return { allowed: false, reason: "edition-mismatch" };
  }

  if (progress.manifestRevision !== evidence.manifestRevision) {
    return { allowed: false, reason: "manifest-mismatch" };
  }

  if (evidence.sectionOrdinal > progress.completedThrough) {
    return { allowed: false, reason: "not-yet-completed" };
  }

  return { allowed: true, reason: "within-completed-progress" };
}
