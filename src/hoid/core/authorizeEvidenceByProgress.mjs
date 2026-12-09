/**
 * Conservative progress gate for evidence candidates.
 * Ordinals must come from a verified edition manifest; never infer them from labels.
 */
export function authorizeEvidenceByProgress({ progress, evidence }) {
  if (!isRecord(progress) || !isRecord(evidence)) return deny("invalid_input");
  if (typeof progress.workId !== "string" || !progress.workId ||
      typeof evidence.workId !== "string" || !evidence.workId) return deny("missing_work");
  if (progress.workId !== evidence.workId) return deny("different_work");
  if (!Number.isSafeInteger(progress.chapterOrdinal) || progress.chapterOrdinal < 0 ||
      !Number.isSafeInteger(evidence.chapterOrdinal) || evidence.chapterOrdinal < 0) {
    return deny("unknown_position");
  }
  if (evidence.chapterOrdinal > progress.chapterOrdinal) return deny("beyond_progress");
  return Object.freeze({ allowed: true, reason: "within_progress" });
}

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}
function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
