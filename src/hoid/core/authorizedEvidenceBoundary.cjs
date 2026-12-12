'use strict';

const { snapshotJson } = require('./snapshotJson.cjs');

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;
const KEYS = ['evidenceId', 'workId', 'editionId', 'manifestRevision', 'chapter', 'sourceRef', 'content'];

function fail(code) { const error = new Error(code); error.code = code; throw error; }
function exactObject(value, keys, code) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(code);
  const actual = Object.keys(value).sort(), expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, i) => key !== expected[i])) fail(code);
}
function id(value, code) { if (typeof value !== 'string' || !ID.test(value)) fail(code); }

function authorizeEvidenceBatch(rawContext, rawBatch) {
  const context = snapshotJson(rawContext, { maxDepth: 8, maxNodes: 2048, maxStringLength: 1024 });
  const batch = snapshotJson(rawBatch, { maxDepth: 8, maxNodes: 12000, maxStringLength: 12000 });
  exactObject(context, ['revision', 'progress'], 'INVALID_READING_CONTEXT');
  if (!Number.isSafeInteger(context.revision) || context.revision < 0 ||
      !Array.isArray(context.progress) || context.progress.length === 0 || context.progress.length > 32) {
    fail('INVALID_READING_CONTEXT');
  }
  if (!Array.isArray(batch) || batch.length === 0 || batch.length > 128) fail('INVALID_EVIDENCE_BATCH');

  const scopes = new Map();
  for (const entry of context.progress) {
    exactObject(entry, ['workId', 'editionId', 'manifestRevision', 'chapter'], 'INVALID_PROGRESS_ENTRY');
    for (const key of ['workId', 'editionId', 'manifestRevision']) id(entry[key], 'INVALID_PROGRESS_ENTRY');
    if (!Number.isSafeInteger(entry.chapter) || entry.chapter < 0 || scopes.has(entry.workId)) {
      fail('INVALID_PROGRESS_ENTRY');
    }
    scopes.set(entry.workId, entry);
  }

  const seen = new Set(), accepted = [];
  for (const item of batch) {
    exactObject(item, KEYS, 'INVALID_EVIDENCE');
    for (const key of ['evidenceId', 'workId', 'editionId', 'manifestRevision', 'sourceRef']) id(item[key], 'INVALID_EVIDENCE');
    if (seen.has(item.evidenceId)) fail('DUPLICATE_EVIDENCE');
    seen.add(item.evidenceId);
    const scope = scopes.get(item.workId);
    if (!scope || scope.editionId !== item.editionId ||
        scope.manifestRevision !== item.manifestRevision ||
        !Number.isSafeInteger(item.chapter) || item.chapter < 0 || item.chapter > scope.chapter) {
      fail('EVIDENCE_OUTSIDE_READING_SCOPE');
    }
    if (typeof item.content !== 'string' || item.content.length === 0 || item.content.length > 12000) {
      fail('INVALID_EVIDENCE_CONTENT');
    }
    accepted.push(item);
  }

  return Object.freeze({
    evidence: Object.freeze(accepted),
    receipt: Object.freeze({
      progressRevision: context.revision,
      evidenceIds: Object.freeze(accepted.map(item => item.evidenceId))
    })
  });
}

module.exports = { authorizeEvidenceBatch };
