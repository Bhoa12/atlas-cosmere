'use strict';

const MAX_EVIDENCE = 128;
const MAX_TEXT_LENGTH = 12000;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;
const EVIDENCE_KEYS = [
  'evidenceId', 'workId', 'editionId', 'manifestRevision', 'chapter',
  'sourceRef', 'content'
];

function fail(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

function exactKeys(value, expected, code) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(code);
  const keys = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (keys.length !== wanted.length || keys.some((key, i) => key !== wanted[i])) fail(code);
}

function identifier(value, code) {
  if (typeof value !== 'string' || !ID.test(value)) fail(code);
}

function authorizeEvidenceBatch(readingContext, evidenceBatch) {
  exactKeys(readingContext, ['revision', 'progress'], 'INVALID_READING_CONTEXT');
  if (!Number.isSafeInteger(readingContext.revision) || readingContext.revision < 0 ||
      !Array.isArray(readingContext.progress) || readingContext.progress.length === 0) {
    fail('INVALID_READING_CONTEXT');
  }
  if (!Array.isArray(evidenceBatch) || evidenceBatch.length === 0 ||
      evidenceBatch.length > MAX_EVIDENCE) fail('INVALID_EVIDENCE_BATCH');

  const progressByWork = new Map();
  for (const entry of readingContext.progress) {
    exactKeys(entry, ['workId', 'editionId', 'manifestRevision', 'chapter'], 'INVALID_PROGRESS_ENTRY');
    identifier(entry.workId, 'INVALID_PROGRESS_ENTRY');
    identifier(entry.editionId, 'INVALID_PROGRESS_ENTRY');
    identifier(entry.manifestRevision, 'INVALID_PROGRESS_ENTRY');
    if (!Number.isSafeInteger(entry.chapter) || entry.chapter < 0 ||
        progressByWork.has(entry.workId)) fail('INVALID_PROGRESS_ENTRY');
    progressByWork.set(entry.workId, entry);
  }

  const seenEvidence = new Set();
  const accepted = [];
  for (const item of evidenceBatch) {
    exactKeys(item, EVIDENCE_KEYS, 'INVALID_EVIDENCE');
    identifier(item.evidenceId, 'INVALID_EVIDENCE');
    identifier(item.workId, 'INVALID_EVIDENCE');
    identifier(item.editionId, 'INVALID_EVIDENCE');
    identifier(item.manifestRevision, 'INVALID_EVIDENCE');
    identifier(item.sourceRef, 'INVALID_EVIDENCE');
    if (seenEvidence.has(item.evidenceId)) fail('DUPLICATE_EVIDENCE');
    seenEvidence.add(item.evidenceId);

    const progress = progressByWork.get(item.workId);
    if (!progress || progress.editionId !== item.editionId ||
        progress.manifestRevision !== item.manifestRevision ||
        !Number.isSafeInteger(item.chapter) || item.chapter < 0 ||
        item.chapter > progress.chapter) fail('EVIDENCE_OUTSIDE_READING_SCOPE');
    if (typeof item.content !== 'string' || item.content.length === 0 ||
        item.content.length > MAX_TEXT_LENGTH) fail('INVALID_EVIDENCE_CONTENT');

    accepted.push(Object.freeze({
      evidenceId: item.evidenceId,
      workId: item.workId,
      editionId: item.editionId,
      manifestRevision: item.manifestRevision,
      chapter: item.chapter,
      sourceRef: item.sourceRef,
      content: item.content
    }));
  }

  const receipt = Object.freeze({
    revision: readingContext.revision,
    evidenceIds: Object.freeze(accepted.map(item => item.evidenceId))
  });
  return Object.freeze({ evidence: Object.freeze(accepted), receipt });
}

module.exports = { authorizeEvidenceBatch };
