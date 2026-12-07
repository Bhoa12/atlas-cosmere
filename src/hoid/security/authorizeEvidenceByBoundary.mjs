/**
 * Fine-grained, fail-closed evidence release gate.
 * boundaryOrdinal must come from a verified edition-specific locator map.
 * This module does not inspect prose or infer chronology.
 */
export function authorizeEvidenceByBoundary({ progress, evidence }) {
  if (!Array.isArray(progress) || !Array.isArray(evidence)) {
    return { authorized: [], rejected: [], reason: "invalid_input" };
  }

  const limits = new Map();
  for (let i = 0; i < progress.length; i += 1) {
    if (!Object.hasOwn(progress, i)) {
      return { authorized: [], rejected: evidence, reason: "sparse_progress" };
    }
    const item = progress[i];
    if (!item || typeof item.workId !== "string" || item.workId.length === 0 ||
        !Number.isSafeInteger(item.maxBoundary) || item.maxBoundary < 0 ||
        limits.has(item.workId)) {
      return { authorized: [], rejected: evidence, reason: "invalid_progress" };
    }
    limits.set(item.workId, item.maxBoundary);
  }

  const authorized = [];
  const rejected = [];
  for (let i = 0; i < evidence.length; i += 1) {
    if (!Object.hasOwn(evidence, i)) {
      rejected.push({ index: i, reason: "sparse_evidence" });
      continue;
    }
    const item = evidence[i];
    if (!item || typeof item.workId !== "string" ||
        !Number.isSafeInteger(item.boundaryOrdinal) || item.boundaryOrdinal < 0 ||
        !limits.has(item.workId) || item.boundaryOrdinal > limits.get(item.workId)) {
      rejected.push(item);
    } else {
      authorized.push(item);
    }
  }
  return {
    authorized,
    rejected,
    reason: rejected.length ? "some_rejected" : "ok",
  };
}
