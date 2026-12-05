/**
 * Provider-neutral evidence authorization gate for Hoid.
 *
 * This module does not retrieve or interpret copyrighted source text. It only
 * authorizes already-extracted evidence metadata against a reader checkpoint.
 * Any missing, malformed, or mismatched scope fails closed.
 */

export type ReadingCheckpoint = {
  workId: string;
  editionId: string;
  manifestRevision: string;
  unitOrdinal: number;
};

export type EvidenceRecord = {
  evidenceId: string;
  workId: string;
  editionId: string;
  manifestRevision: string;
  startOrdinal: number;
  endOrdinal: number;
  provenanceId: string;
  status: "verified";
};

export type GateResult =
  | { allowed: true; evidenceId: string }
  | {
      allowed: false;
      reason:
        | "invalid-checkpoint"
        | "invalid-evidence"
        | "scope-mismatch"
        | "beyond-progress"
        | "unverified";
    };

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validOrdinal = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

export function authorizeEvidence(
  checkpoint: ReadingCheckpoint,
  evidence: EvidenceRecord,
): GateResult {
  // Validate checkpoint before touching evidence.
  if (
    !checkpoint ||
    !nonEmpty(checkpoint.workId) ||
    !nonEmpty(checkpoint.editionId) ||
    !nonEmpty(checkpoint.manifestRevision) ||
    !validOrdinal(checkpoint.unitOrdinal)
  ) {
    return { allowed: false, reason: "invalid-checkpoint" };
  }

  if (
    !evidence ||
    !nonEmpty(evidence.evidenceId) ||
    !nonEmpty(evidence.workId) ||
    !nonEmpty(evidence.editionId) ||
    !nonEmpty(evidence.manifestRevision) ||
    !nonEmpty(evidence.provenanceId) ||
    !validOrdinal(evidence.startOrdinal) ||
    !validOrdinal(evidence.endOrdinal) ||
    evidence.startOrdinal > evidence.endOrdinal
  ) {
    return { allowed: false, reason: "invalid-evidence" };
  }

  if (evidence.status !== "verified") {
    return { allowed: false, reason: "unverified" };
  }

  if (
    evidence.workId !== checkpoint.workId ||
    evidence.editionId !== checkpoint.editionId ||
    evidence.manifestRevision !== checkpoint.manifestRevision
  ) {
    return { allowed: false, reason: "scope-mismatch" };
  }

  if (evidence.endOrdinal > checkpoint.unitOrdinal) {
    return { allowed: false, reason: "beyond-progress" };
  }

  return { allowed: true, evidenceId: evidence.evidenceId };
}
