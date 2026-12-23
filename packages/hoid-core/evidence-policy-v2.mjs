const REASONS = Object.freeze({
  INVALID_PROGRESS: "invalid_progress",
  INVALID_EVIDENCE: "invalid_evidence",
  UNVERIFIED_SOURCE: "unverified_source",
  UNSUPPORTED_SCOPE: "unsupported_scope",
  BOOK_MISMATCH: "book_mismatch",
  EDITION_MISMATCH: "edition_mismatch",
  INVALID_UNIT: "invalid_unit",
  FUTURE_UNIT: "future_unit",
});

/**
 * Evaluates one evidence record against an explicit reader position.
 * This module is deliberately provider-agnostic and never inspects prose.
 *
 * Progress: { bookId, editionId, maxUnitIndex }
 * Evidence: { id, bookId, editionId, unitIndex, scope, sourceStatus }
 */
export function evaluateEvidenceV2(progress, evidence) {
  if (!progress || typeof progress.bookId !== "string" ||
      !progress.bookId.trim() || typeof progress.editionId !== "string" ||
      !progress.editionId.trim() || !Number.isSafeInteger(progress.maxUnitIndex) ||
      progress.maxUnitIndex < 0) {
    return deny(REASONS.INVALID_PROGRESS);
  }

  if (!evidence || typeof evidence !== "object" ||
      typeof evidence.id !== "string" || !evidence.id.trim()) {
    return deny(REASONS.INVALID_EVIDENCE);
  }
  if (evidence.sourceStatus !== "verified") return deny(REASONS.UNVERIFIED_SOURCE);
  if (evidence.scope !== "book") return deny(REASONS.UNSUPPORTED_SCOPE);
  if (evidence.bookId !== progress.bookId) return deny(REASONS.BOOK_MISMATCH);
  if (evidence.editionId !== progress.editionId) return deny(REASONS.EDITION_MISMATCH);
  if (!Number.isSafeInteger(evidence.unitIndex) || evidence.unitIndex < 0) {
    return deny(REASONS.INVALID_UNIT);
  }
  if (evidence.unitIndex > progress.maxUnitIndex) return deny(REASONS.FUTURE_UNIT);

  return Object.freeze({ allowed: true, reason: null, evidenceId: evidence.id });
}

export function filterEvidenceV2(progress, evidenceRecords) {
  if (!Array.isArray(evidenceRecords)) {
    return Object.freeze({ allowed: Object.freeze([]), rejected: Object.freeze([
      Object.freeze({ evidence: null, reason: REASONS.INVALID_EVIDENCE }),
    ]) });
  }

  const allowed = [];
  const rejected = [];
  for (const evidence of evidenceRecords) {
    const decision = evaluateEvidenceV2(progress, evidence);
    if (decision.allowed) allowed.push(evidence);
    else rejected.push(Object.freeze({ evidence, reason: decision.reason }));
  }
  return Object.freeze({
    allowed: Object.freeze(allowed),
    rejected: Object.freeze(rejected),
  });
}

function deny(reason) {
  return Object.freeze({ allowed: false, reason, evidenceId: null });
}

export const EVIDENCE_DENIAL_REASONS = REASONS;
