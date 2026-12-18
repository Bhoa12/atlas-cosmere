/**
 * Trusted reader-progress gate for Hoid.
 * Pure domain logic: persistence and authentication remain adapter responsibilities.
 */

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim().length > 0;

export function createReaderSnapshot(authenticatedReaderId, progress) {
  if (!isNonEmptyString(authenticatedReaderId)) {
    return { ok: false, reason: "UNAUTHENTICATED" };
  }
  if (!isRecord(progress)) {
    return { ok: false, reason: "PROGRESS_UNAVAILABLE" };
  }
  const {
    readerId, revision, workId, editionId, completedThrough,
    positionChapter, positionStatus,
  } = progress;

  if (readerId !== authenticatedReaderId) {
    return { ok: false, reason: "READER_MISMATCH" };
  }
  if (!Number.isSafeInteger(revision) || revision < 0 ||
      !isNonEmptyString(workId) || !isNonEmptyString(editionId) ||
      !Number.isSafeInteger(completedThrough) || completedThrough < 0 ||
      !Number.isSafeInteger(positionChapter) || positionChapter < 1 ||
      !["opened", "in_progress", "completed"].includes(positionStatus)) {
    return { ok: false, reason: "INVALID_PROGRESS" };
  }
  if ((positionStatus === "completed" && completedThrough < positionChapter) ||
      (positionStatus !== "completed" && completedThrough >= positionChapter)) {
    return { ok: false, reason: "INCONSISTENT_PROGRESS" };
  }

  const snapshot = {
    readerId, revision, workId, editionId, completedThrough,
    positionChapter, positionStatus,
  };
  return { ok: true, snapshot: Object.freeze(snapshot) };
}

/**
 * Evidence is authorized only when it belongs to the exact work and edition,
 * and its chapter is at or before the last explicitly completed chapter.
 */
export function authorizeEvidence(snapshot, evidence) {
  if (!isRecord(snapshot) || !isRecord(evidence)) {
    return { authorized: false, reason: "INVALID_INPUT" };
  }
  if (evidence.workId !== snapshot.workId) {
    return { authorized: false, reason: "WORK_MISMATCH" };
  }
  if (evidence.editionId !== snapshot.editionId) {
    return { authorized: false, reason: "EDITION_MISMATCH" };
  }
  if (!Number.isSafeInteger(evidence.chapter) || evidence.chapter < 1) {
    return { authorized: false, reason: "INVALID_EVIDENCE_LOCATION" };
  }
  if (evidence.chapter > snapshot.completedThrough) {
    return { authorized: false, reason: "SPOILER_BOUNDARY" };
  }
  if (!isNonEmptyString(evidence.evidenceId)) {
    return { authorized: false, reason: "MISSING_EVIDENCE_ID" };
  }
  return { authorized: true, evidenceId: evidence.evidenceId };
}

/**
 * Publication is allowed only if the authoritative progress revision is
 * unchanged. On mismatch, callers must discard and regenerate the answer.
 */
export function checkPublicationRevision(snapshot, currentProgress) {
  if (!isRecord(snapshot) || !isRecord(currentProgress)) {
    return { publish: false, reason: "PROGRESS_UNAVAILABLE" };
  }
  if (currentProgress.readerId !== snapshot.readerId ||
      currentProgress.workId !== snapshot.workId ||
      currentProgress.editionId !== snapshot.editionId) {
    return { publish: false, reason: "PROGRESS_SCOPE_CHANGED" };
  }
  if (currentProgress.revision !== snapshot.revision) {
    return { publish: false, reason: "PROGRESS_REVISION_CHANGED" };
  }
  return { publish: true };
}
