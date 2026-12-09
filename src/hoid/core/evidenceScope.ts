/**
 * Hoid's provider-neutral, metadata-only evidence boundary.
 *
 * This module does not read EPUBs, authenticate manifests, detect semantic
 * spoilers, or establish factual entailment. Callers must supply attestations
 * from trusted source/progress adapters; unknown or malformed data is denied.
 */

export type ReaderProgress = Readonly<{
  workId: string;
  editionId: string;
  boundaryMapRevision: string;
  progressRevision: string;
  boundaryOrdinal: number;
}>;

export type EvidenceLocator = Readonly<{
  evidenceId: string;
  workId: string;
  editionId: string;
  boundaryMapRevision: string;
  sourceVerified: boolean;
  locatorVerified: boolean;
  startOrdinal: number;
  endOrdinal: number;
}>;

export type ScopeDecision =
  | Readonly<{ allowed: true; evidenceId: string }>
  | Readonly<{
      allowed: false;
      reason:
        | "invalid_input"
        | "scope_mismatch"
        | "unverified_source"
        | "invalid_interval"
        | "beyond_progress";
    }>;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isOrdinal = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

/**
 * Structural scope check only. Never treat allowed=true as spoiler clearance.
 */
export function authorizeEvidenceScope(
  progress: ReaderProgress,
  evidence: EvidenceLocator,
): ScopeDecision {
  if (
    !progress ||
    !evidence ||
    !isNonEmptyString(progress.workId) ||
    !isNonEmptyString(progress.editionId) ||
    !isNonEmptyString(progress.boundaryMapRevision) ||
    !isNonEmptyString(progress.progressRevision) ||
    !isOrdinal(progress.boundaryOrdinal) ||
    !isNonEmptyString(evidence.evidenceId) ||
    !isNonEmptyString(evidence.workId) ||
    !isNonEmptyString(evidence.editionId) ||
    !isNonEmptyString(evidence.boundaryMapRevision) ||
    typeof evidence.sourceVerified !== "boolean" ||
    typeof evidence.locatorVerified !== "boolean" ||
    !isOrdinal(evidence.startOrdinal) ||
    !isOrdinal(evidence.endOrdinal)
  ) {
    return { allowed: false, reason: "invalid_input" };
  }

  if (
    evidence.workId !== progress.workId ||
    evidence.editionId !== progress.editionId ||
    evidence.boundaryMapRevision !== progress.boundaryMapRevision
  ) {
    return { allowed: false, reason: "scope_mismatch" };
  }

  if (!evidence.sourceVerified || !evidence.locatorVerified) {
    return { allowed: false, reason: "unverified_source" };
  }

  if (evidence.startOrdinal > evidence.endOrdinal) {
    return { allowed: false, reason: "invalid_interval" };
  }

  if (evidence.endOrdinal > progress.boundaryOrdinal) {
    return { allowed: false, reason: "beyond_progress" };
  }

  return { allowed: true, evidenceId: evidence.evidenceId };
}
