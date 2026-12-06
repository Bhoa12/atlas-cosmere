/**
 * Hoid safe-context boundary.
 *
 * This module is deliberately provider-agnostic and contains no EPUB parsing,
 * network access, or copyrighted prose. Callers must supply verified structural
 * metadata and must not treat this check as semantic fact verification.
 */

export type ReadingProgress =
  | { status: 'confirmed'; workId: string; editionId: string; throughUnit: number; revision: string }
  | { status: 'unknown' };

export interface EvidenceLocator {
  evidenceId: string;
  workId: string;
  editionId: string;
  unit: number;
  verified: boolean;
}

export type EvidenceDecision =
  | { allowed: true; evidenceId: string }
  | { allowed: false; reason: 'progress-unknown' | 'unverified' | 'wrong-work' | 'wrong-edition' | 'beyond-progress' | 'invalid-locator' };

/**
 * Fail closed: only verified evidence from the exact confirmed work/edition,
 * at or before the reader's confirmed position, is eligible.
 * Cross-work knowledge requires a future explicit dependency policy; it is
 * intentionally not inferred here.
 */
export function authorizeEvidence(
  progress: ReadingProgress,
  evidence: EvidenceLocator,
): EvidenceDecision {
  if (progress.status !== 'confirmed') return { allowed: false, reason: 'progress-unknown' };
  if (!evidence.verified) return { allowed: false, reason: 'unverified' };
  if (!evidence.evidenceId || !Number.isInteger(evidence.unit) || evidence.unit < 0 ||
      !Number.isInteger(progress.throughUnit) || progress.throughUnit < 0) {
    return { allowed: false, reason: 'invalid-locator' };
  }
  if (evidence.workId !== progress.workId) return { allowed: false, reason: 'wrong-work' };
  if (evidence.editionId !== progress.editionId) return { allowed: false, reason: 'wrong-edition' };
  if (evidence.unit > progress.throughUnit) return { allowed: false, reason: 'beyond-progress' };
  return { allowed: true, evidenceId: evidence.evidenceId };
}
