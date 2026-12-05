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
 * Fail-closed comparison. A position from another work, edition, or manifest
 * can never be made comparable by matching chapter numbers or ordinals alone.
 * The boundary also contains exceptions from hostile getters/proxies.
 */
export function authorizeEvidence(
  progress: ReadingPosition,
  evidence: EvidenceCoordinate,
): SpoilerDecision {
  try {
    if (
      !validText(progress?.workId) ||
      !validText(progress?.editionId) ||
      !validText(progress?.manifestRevision) ||
      !validOrdinal(progress?.unitOrdinal)
    ) {
      return { allowed: false, reason: "invalid-progress" };
    }

    if (
      !validText(evidence?.evidenceId) ||
      !validText(evidence?.workId) ||
      !validText(evidence?.editionId) ||
      !validText(evidence?.manifestRevision) ||
      !validOrdinal(evidence?.unitOrdinal)
    ) {
      return { allowed: false, reason: "invalid-evidence" };
    }

    if (
      progress.workId !== evidence.workId ||
      progress.editionId !== evidence.editionId ||
      progress.manifestRevision !== evidence.manifestRevision
    ) {
      return { allowed: false, reason: "scope-mismatch" };
    }

    if (evidence.unitOrdinal > progress.unitOrdinal) {
      return { allowed: false, reason: "beyond-progress" };
    }

    return { allowed: true, reason: "within-progress" };
  } catch {
    return { allowed: false, reason: "invalid-input" };
  }
}
