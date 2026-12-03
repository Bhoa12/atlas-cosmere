/**
 * Provider-neutral answer release gate for Hoid IA.
 *
 * This module does not determine truth or retrieve book text. It only decides
 * whether a prepared answer may proceed, based on host-verified facts.
 */
export type GateFailure =
  | "empty-answer"
  | "missing-claims"
  | "unverified-claim"
  | "missing-evidence"
  | "unknown-work"
  | "spoiler-boundary"
  | "stale-progress";

export interface ClaimCheck {
  id: string;
  evidenceIds: readonly string[];
  /** Set only by the trusted evidence verifier, never by an LLM adapter. */
  verified: boolean;
}

export interface EvidenceCheck {
  id: string;
  workId: string;
  /** Canonical section ordinal from the trusted edition manifest. */
  sectionOrdinal: number;
  /** Whether retrieval and provenance were verified by the host. */
  provenanceVerified: boolean;
}

export interface WorkProgress {
  workId: string;
  editionId: string;
  manifestRevision: string;
  completedThrough: number;
}

export interface AnswerCandidate {
  text: string;
  claims: readonly ClaimCheck[];
  evidence: readonly EvidenceCheck[];
  progress: readonly WorkProgress[];
  expectedProgressRevision: string;
  currentProgressRevision: string;
}

export type AnswerGateResult =
  | { allowed: true; evidenceIds: readonly string[] }
  | { allowed: false; reason: GateFailure };

/**
 * Fail-closed release check. Caller must still perform atomic publication
 * against current progress; this pure check is not a publication lease.
 */
export function evaluateAnswerCandidate(
  candidate: AnswerCandidate,
): AnswerGateResult {
  if (typeof candidate.text !== "string" || candidate.text.trim().length === 0) {
    return { allowed: false, reason: "empty-answer" };
  }
  if (!Array.isArray(candidate.claims) || candidate.claims.length === 0) {
    return { allowed: false, reason: "missing-claims" };
  }
  if (candidate.expectedProgressRevision !== candidate.currentProgressRevision) {
    return { allowed: false, reason: "stale-progress" };
  }

  const evidenceById = new Map<string, EvidenceCheck>();
  for (const evidence of candidate.evidence) {
    if (!evidence || typeof evidence.id !== "string" || evidence.id.length === 0 ||
        evidenceById.has(evidence.id) ||
        typeof evidence.workId !== "string" || evidence.workId.length === 0 ||
        !Number.isSafeInteger(evidence.sectionOrdinal) || evidence.sectionOrdinal < 0 ||
        evidence.provenanceVerified !== true) {
      return { allowed: false, reason: "missing-evidence" };
    }
    evidenceById.set(evidence.id, evidence);
  }

  const progressByWork = new Map<string, WorkProgress>();
  for (const progress of candidate.progress) {
    if (!progress || !progress.workId || !progress.editionId ||
        !progress.manifestRevision ||
        !Number.isSafeInteger(progress.completedThrough) ||
        progress.completedThrough < 0 || progressByWork.has(progress.workId)) {
      return { allowed: false, reason: "unknown-work" };
    }
    progressByWork.set(progress.workId, progress);
  }

  const used = new Set<string>();
  const claimIds = new Set<string>();
  for (const claim of candidate.claims) {
    if (!claim || !claim.id || claimIds.has(claim.id)) {
      return { allowed: false, reason: "missing-claims" };
    }
    claimIds.add(claim.id);
    if (claim.verified !== true) {
      return { allowed: false, reason: "unverified-claim" };
    }
    if (!Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
      return { allowed: false, reason: "missing-evidence" };
    }
    for (const evidenceId of claim.evidenceIds) {
      const evidence = evidenceById.get(evidenceId);
      if (!evidence) return { allowed: false, reason: "missing-evidence" };
      const progress = progressByWork.get(evidence.workId);
      if (!progress) return { allowed: false, reason: "unknown-work" };
      if (evidence.sectionOrdinal > progress.completedThrough) {
        return { allowed: false, reason: "spoiler-boundary" };
      }
      used.add(evidenceId);
    }
  }

  return { allowed: true, evidenceIds: Object.freeze([...used]) };
}
