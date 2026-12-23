/**
 * Conservative, provider-independent authorization of book-scoped evidence.
 * This module makes no claim that a manifest or source is genuine: callers
 * must supply records produced by trusted ingestion and progress services.
 */
const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isOrdinal = (value) => Number.isSafeInteger(value) && value >= -1;

export const READING_CONTEXT_POLICY_VERSION = 1;

export function evaluateReadingEvidence(progress, evidence) {
  const deny = (reason) => ({ allowed: false, reason, policyVersion: READING_CONTEXT_POLICY_VERSION });

  if (!progress || typeof progress !== "object" || !evidence || typeof evidence !== "object") {
    return deny("INVALID_INPUT");
  }
  if (!isNonEmptyString(progress.bookId) ||
      !isNonEmptyString(progress.editionId) ||
      !isNonEmptyString(progress.manifestId) ||
      progress.manifestVerified !== true ||
      !isOrdinal(progress.lastCompletedOrdinal)) {
    return deny("PROGRESS_NOT_VERIFIED");
  }
  if (!isNonEmptyString(evidence.id) ||
      !isNonEmptyString(evidence.bookId) ||
      !isNonEmptyString(evidence.editionId) ||
      !isNonEmptyString(evidence.manifestId) ||
      !Number.isSafeInteger(evidence.unitOrdinal) ||
      evidence.unitOrdinal < 0) {
    return deny("EVIDENCE_METADATA_INVALID");
  }
  if (evidence.provenanceStatus !== "verified") return deny("PROVENANCE_NOT_VERIFIED");
  if (evidence.scope !== "book") return deny("SCOPE_NOT_BOOK_LOCAL");
  if (evidence.bookId !== progress.bookId) return deny("BOOK_MISMATCH");
  if (evidence.editionId !== progress.editionId) return deny("EDITION_MISMATCH");
  if (evidence.manifestId !== progress.manifestId) return deny("MANIFEST_MISMATCH");
  if (evidence.unitOrdinal > progress.lastCompletedOrdinal) return deny("BEYOND_READER_PROGRESS");

  return { allowed: true, reason: "AUTHORIZED", policyVersion: READING_CONTEXT_POLICY_VERSION };
}

export function filterReadingEvidence(progress, evidenceItems) {
  if (!Array.isArray(evidenceItems)) {
    return { allowed: [], rejected: [{ evidenceId: null, reason: "INVALID_EVIDENCE_COLLECTION" }] };
  }
  const allowed = [];
  const rejected = [];
  for (const evidence of evidenceItems) {
    const decision = evaluateReadingEvidence(progress, evidence);
    if (decision.allowed) allowed.push(evidence);
    else rejected.push({
      evidenceId: isNonEmptyString(evidence?.id) ? evidence.id : null,
      reason: decision.reason
    });
  }
  return { allowed, rejected };
}
