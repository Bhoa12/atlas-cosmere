/**
 * Provider-independent spoiler evidence gate.
 * Evidence is usable only when its book/edition and reading boundary are explicit.
 * Missing provenance fails closed.
 */
const text = (v) => typeof v === "string" && v.trim().length > 0;

export function evaluateEvidence({ evidence, progress }) {
  if (!evidence || !progress) return { allowed: false, reason: "MISSING_CONTEXT" };
  if (!text(evidence.id) || !text(evidence.bookId) || !text(evidence.editionId)) {
    return { allowed: false, reason: "MISSING_PROVENANCE" };
  }
  if (!text(progress.bookId) || !text(progress.editionId) ||
      !Number.isSafeInteger(progress.maxUnitOrder) || progress.maxUnitOrder < 0) {
    return { allowed: false, reason: "INVALID_PROGRESS" };
  }
  if (evidence.spoilerScope !== "book-local") {
    return { allowed: false, reason: "UNSAFE_SCOPE" };
  }
  if (evidence.bookId !== progress.bookId || evidence.editionId !== progress.editionId) {
    return { allowed: false, reason: "SCOPE_MISMATCH" };
  }
  if (!Number.isSafeInteger(evidence.unitOrder) || evidence.unitOrder < 0) {
    return { allowed: false, reason: "MISSING_BOUNDARY" };
  }
  if (evidence.unitOrder > progress.maxUnitOrder) {
    return { allowed: false, reason: "AFTER_READING_PROGRESS" };
  }
  if (evidence.verification !== "source-backed") {
    return { allowed: false, reason: "UNVERIFIED_EVIDENCE" };
  }
  return { allowed: true, reason: "WITHIN_READING_PROGRESS" };
}

export function filterEvidence(evidenceItems, progress) {
  if (!Array.isArray(evidenceItems)) return { allowed: [], rejected: [] };
  const allowed = [];
  const rejected = [];
  for (const evidence of evidenceItems) {
    const decision = evaluateEvidence({ evidence, progress });
    (decision.allowed ? allowed : rejected).push({ evidence, decision });
  }
  return { allowed, rejected };
}
