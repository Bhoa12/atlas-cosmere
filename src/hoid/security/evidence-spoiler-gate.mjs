/**
 * Fail-closed authorization for chapter-scoped evidence.
 * This module handles metadata only; it must never receive copyrighted passages.
 */
export function authorizeEvidence({ evidence, progress }) {
  const deny = (code) => ({ allowed: false, code });
  if (!evidence || !progress || typeof evidence !== "object" || typeof progress !== "object") {
    return deny("INVALID_INPUT");
  }
  if (typeof evidence.id !== "string" || !evidence.id ||
      !Array.isArray(evidence.sourceUnits) || evidence.sourceUnits.length === 0) {
    return deny("INVALID_EVIDENCE");
  }
  if (!progress.byWork || typeof progress.byWork !== "object" || Array.isArray(progress.byWork)) {
    return deny("INVALID_PROGRESS");
  }
  for (const unit of evidence.sourceUnits) {
    if (!unit || typeof unit.workId !== "string" || typeof unit.editionId !== "string" ||
        !Number.isSafeInteger(unit.chapterOrdinal) || unit.chapterOrdinal < 1) {
      return deny("INVALID_SOURCE_UNIT");
    }
    if (!Object.hasOwn(progress.byWork, unit.workId)) {
      return deny("PROGRESS_MISSING_OR_EDITION_MISMATCH");
    }
    const readerState = progress.byWork[unit.workId];
    if (!readerState || readerState.editionId !== unit.editionId ||
        !Number.isSafeInteger(readerState.throughChapter) || readerState.throughChapter < 0) {
      return deny("PROGRESS_MISSING_OR_EDITION_MISMATCH");
    }
    if (unit.chapterOrdinal > readerState.throughChapter) {
      return deny("BEYOND_READER_PROGRESS");
    }
  }
  return { allowed: true, code: "AUTHORIZED", evidenceId: evidence.id };
}
