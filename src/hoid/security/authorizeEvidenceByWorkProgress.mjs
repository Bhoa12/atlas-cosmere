/**
 * Fail-closed authorization for evidence scoped to a specific work.
 * Chapter ordinals must come from a verified edition-specific structure.
 * This module does not infer cross-work chronology or inspect prose.
 */
export function authorizeEvidenceByWorkProgress({ progress, evidence }) {
  if (!Array.isArray(progress) || !Array.isArray(evidence)) {
    return { authorized: [], rejected: evidence ?? [], reason: "invalid_input" };
  }

  const limits = new Map();
  for (const item of progress) {
    if (!item || typeof item.workId !== "string" || !item.workId ||
        !Number.isSafeInteger(item.maxChapter) || item.maxChapter < 0 ||
        limits.has(item.workId)) {
      return { authorized: [], rejected: evidence, reason: "invalid_progress" };
    }
    limits.set(item.workId, item.maxChapter);
  }

  const authorized = [];
  const rejected = [];
  for (const item of evidence) {
    if (!item || typeof item.workId !== "string" ||
        !Number.isSafeInteger(item.chapter) || item.chapter < 0 ||
        !limits.has(item.workId) || item.chapter > limits.get(item.workId)) {
      rejected.push(item);
    } else {
      authorized.push(item);
    }
  }
  return { authorized, rejected, reason: rejected.length ? "some_rejected" : "ok" };
}
