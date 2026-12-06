/**
 * Hoid safe-context boundary.
 *
 * Provider-agnostic metadata gate. It performs no EPUB parsing or network I/O
 * and is not semantic fact verification or cross-work spoiler authorization.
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
 * Snapshot each caller-controlled field once and fail closed if accessors or
 * proxies throw. Only exact-work/edition evidence at or before the confirmed
 * unit is eligible. Cross-work knowledge needs a separate explicit policy.
 */
export function authorizeEvidence(
  progress: ReadingProgress,
  evidence: EvidenceLocator,
): EvidenceDecision {
  try {
    const p = {
      status: progress?.status,
      workId: progress?.workId,
      editionId: progress?.editionId,
      throughUnit: progress?.throughUnit,
      revision: progress?.revision,
    };
    const e = {
      evidenceId: evidence?.evidenceId,
      workId: evidence?.workId,
      editionId: evidence?.editionId,
      unit: evidence?.unit,
      verified: evidence?.verified,
    };

    if (p.status !== 'confirmed') return { allowed: false, reason: 'progress-unknown' };
    if (e.verified !== true) return { allowed: false, reason: 'unverified' };
    if (
      !isNonEmptyString(p.workId) ||
      !isNonEmptyString(p.editionId) ||
      !isNonEmptyString(p.revision) ||
      !isNonEmptyString(e.evidenceId) ||
      !isNonEmptyString(e.workId) ||
      !isNonEmptyString(e.editionId) ||
      !Number.isSafeInteger(p.throughUnit) || p.throughUnit < 0 ||
      !Number.isSafeInteger(e.unit) || e.unit < 0
    ) {
      return { allowed: false, reason: 'invalid-locator' };
    }
    if (e.workId !== p.workId) return { allowed: false, reason: 'wrong-work' };
    if (e.editionId !== p.editionId) return { allowed: false, reason: 'wrong-edition' };
    if (e.unit > p.throughUnit) return { allowed: false, reason: 'beyond-progress' };
    return { allowed: true, evidenceId: e.evidenceId };
  } catch {
    return { allowed: false, reason: 'invalid-locator' };
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
