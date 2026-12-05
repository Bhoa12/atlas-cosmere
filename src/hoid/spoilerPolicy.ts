/**
 * Provider-neutral spoiler scope guard.
 *
 * This module makes no claim about source authenticity or factual support.
 * It only answers whether a located evidence unit is within the reader's
 * authorized position for the same work, edition and manifest revision.
 * Unknown, mismatched, or hostile inputs fail closed.
 */

export type ReadingPosition = Readonly<{
  workId: string;
  editionId: string;
  manifestRevision: string;
  /** Monotonic ordinal assigned by the trusted reading manifest. */
  unitOrdinal: number;
}>;

export type EvidenceCoordinate = ReadingPosition & Readonly<{
  evidenceId: string;
}>;

export type SpoilerDecision =
  | Readonly<{ allowed: true; reason: "within-progress" }>
  | Readonly<{
      allowed: false;
      reason:
        | "invalid-progress"
        | "invalid-evidence"
        | "invalid-input"
        | "scope-mismatch"
        | "beyond-progress";
    }>;

const validText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validOrdinal = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

/**
 * Snapshot every untrusted property exactly once before validation/comparison.
 * Re-reading accessors could otherwise validate one value and compare another.
 */
export function authorizeEvidence(
  progress: ReadingPosition,
  evidence: EvidenceCoordinate,
): SpoilerDecision {
  try {
    const p = {
      workId: progress?.workId,
      editionId: progress?.editionId,
      manifestRevision: progress?.manifestRevision,
      unitOrdinal: progress?.unitOrdinal,
    };
    const e = {
      evidenceId: evidence?.evidenceId,
      workId: evidence?.workId,
      editionId: evidence?.editionId,
      manifestRevision: evidence?.manifestRevision,
      unitOrdinal: evidence?.unitOrdinal,
    };

    if (
      !validText(p.workId) ||
      !validText(p.editionId) ||
      !validText(p.manifestRevision) ||
      !validOrdinal(p.unitOrdinal)
    ) {
      return { allowed: false, reason: "invalid-progress" };
    }

    if (
      !validText(e.evidenceId) ||
      !validText(e.workId) ||
      !validText(e.editionId) ||
      !validText(e.manifestRevision) ||
      !validOrdinal(e.unitOrdinal)
    ) {
      return { allowed: false, reason: "invalid-evidence" };
    }

    if (
      p.workId !== e.workId ||
      p.editionId !== e.editionId ||
      p.manifestRevision !== e.manifestRevision
    ) {
      return { allowed: false, reason: "scope-mismatch" };
    }

    if (e.unitOrdinal > p.unitOrdinal) {
      return { allowed: false, reason: "beyond-progress" };
    }

    return { allowed: true, reason: "within-progress" };
  } catch {
    return { allowed: false, reason: "invalid-input" };
  }
}
