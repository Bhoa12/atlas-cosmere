'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function fail(code) {
  return Object.freeze({ status: 'abstain', code, evidence: Object.freeze([]) });
}

function retrieveAuthorizedEvidence({ query, work, progress, evidence } = {}) {
  if (typeof query !== 'string' || query.trim().length === 0) return fail('INVALID_QUERY');
  if (!work || typeof work.workId !== 'string' || typeof work.editionId !== 'string' ||
      typeof work.manifestRevision !== 'string' || !Array.isArray(work.chapters) ||
      !Array.isArray(evidence) || !progress) return fail('INVALID_INPUT');

  if (progress.workId !== work.workId || progress.editionId !== work.editionId ||
      progress.manifestRevision !== work.manifestRevision ||
      !Number.isSafeInteger(progress.completedThroughOrdinal) ||
      progress.completedThroughOrdinal < 0 ||
      typeof progress.revision !== 'string' || progress.revision.length === 0) {
    return fail('PROGRESS_MISMATCH');
  }

  const chapterOrdinals = new Map();
  for (const chapter of work.chapters) {
    if (!chapter || typeof chapter.chapterId !== 'string' ||
        !Number.isSafeInteger(chapter.ordinal) || chapter.ordinal < 1 ||
        chapterOrdinals.has(chapter.chapterId) ||
        [...chapterOrdinals.values()].includes(chapter.ordinal)) {
      return fail('INVALID_MANIFEST');
    }
    chapterOrdinals.set(chapter.chapterId, chapter.ordinal);
  }

  const seen = new Set();
  const authorized = [];
  for (const item of evidence) {
    if (!item || typeof item.evidenceId !== 'string' ||
        typeof item.workId !== 'string' || typeof item.editionId !== 'string' ||
        typeof item.manifestRevision !== 'string' ||
        typeof item.chapterId !== 'string' ||
        typeof item.summary !== 'string' || item.summary.length === 0 ||
        typeof item.sourceRevision !== 'string' ||
        !hasOwn(item, 'summary')) return fail('INVALID_EVIDENCE');
    if (seen.has(item.evidenceId)) return fail('DUPLICATE_EVIDENCE');
    seen.add(item.evidenceId);

    if (item.workId !== work.workId || item.editionId !== work.editionId ||
        item.manifestRevision !== work.manifestRevision) continue;
    const ordinal = chapterOrdinals.get(item.chapterId);
    if (ordinal === undefined) return fail('UNKNOWN_CHAPTER');
    if (ordinal <= progress.completedThroughOrdinal) {
      authorized.push(Object.freeze({
        evidenceId: item.evidenceId,
        workId: item.workId,
        editionId: item.editionId,
        manifestRevision: item.manifestRevision,
        chapterId: item.chapterId,
        chapterOrdinal: ordinal,
        sourceRevision: item.sourceRevision,
        summary: item.summary
      }));
    }
  }

  if (authorized.length === 0) return fail('NO_AUTHORIZED_EVIDENCE');
  return Object.freeze({
    status: 'ok',
    progressRevision: progress.revision,
    evidence: Object.freeze(authorized)
  });
}

module.exports = { retrieveAuthorizedEvidence };
