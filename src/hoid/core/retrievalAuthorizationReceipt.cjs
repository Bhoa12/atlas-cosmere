'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function abstain(code) {
  return Object.freeze({ status: 'abstain', code, receipt: null });
}

/**
 * Validate and freeze the authorization receipt returned by chapter-scoped
 * retrieval. This does not discover evidence or assess semantic spoiler risk.
 */
function createRetrievalAuthorizationReceipt({ request, retrieval } = {}) {
  if (!request || !retrieval || typeof request !== 'object' ||
      typeof retrieval !== 'object' || Array.isArray(request) ||
      Array.isArray(retrieval)) return abstain('INVALID_INPUT');

  const { workId, editionId, manifestRevision, progressRevision,
    completedThroughOrdinal } = request;

  if (![workId, editionId, manifestRevision, progressRevision].every(
      value => typeof value === 'string' && value.length > 0) ||
      !Number.isSafeInteger(completedThroughOrdinal) ||
      completedThroughOrdinal < 0) return abstain('INVALID_READING_SCOPE');

  if (retrieval.status !== 'ok' || !Array.isArray(retrieval.evidence) ||
      retrieval.evidence.length === 0) return abstain('RETRIEVAL_NOT_AUTHORIZED');

  if (retrieval.progressRevision !== progressRevision) {
    return abstain('STALE_PROGRESS_REVISION');
  }

  const seen = new Set();
  const evidence = [];

  for (const item of retrieval.evidence) {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
        !hasOwn(item, 'evidenceId') || !hasOwn(item, 'chapterOrdinal') ||
        typeof item.evidenceId !== 'string' || item.evidenceId.length === 0 ||
        !Number.isSafeInteger(item.chapterOrdinal) || item.chapterOrdinal < 1 ||
        typeof item.workId !== 'string' || typeof item.editionId !== 'string' ||
        typeof item.manifestRevision !== 'string' ||
        typeof item.chapterId !== 'string' || typeof item.sourceRevision !== 'string') {
      return abstain('MALFORMED_EVIDENCE');
    }

    if (seen.has(item.evidenceId)) return abstain('DUPLICATE_EVIDENCE');
    seen.add(item.evidenceId);

    if (item.workId !== workId || item.editionId !== editionId ||
        item.manifestRevision !== manifestRevision) {
      return abstain('EVIDENCE_SCOPE_MISMATCH');
    }

    if (item.chapterOrdinal > completedThroughOrdinal) {
      return abstain('FUTURE_EVIDENCE');
    }

    evidence.push(Object.freeze({
      evidenceId: item.evidenceId,
      workId: item.workId,
      editionId: item.editionId,
      manifestRevision: item.manifestRevision,
      chapterId: item.chapterId,
      chapterOrdinal: item.chapterOrdinal,
      sourceRevision: item.sourceRevision
    }));
  }

  const receipt = Object.freeze({
    requestId: typeof request.requestId === 'string' ? request.requestId : null,
    workId,
    editionId,
    manifestRevision,
    progressRevision,
    completedThroughOrdinal,
    evidence: Object.freeze(evidence)
  });

  return Object.freeze({ status: 'ok', code: 'AUTHORIZED', receipt });
}

module.exports = { createRetrievalAuthorizationReceipt };
