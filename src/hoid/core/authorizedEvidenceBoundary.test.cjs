'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidenceBatch } = require('./authorizedEvidenceBoundary.cjs');

const context = {
  revision: 4,
  progress: [
    { workId: 'mistborn-1', editionId: 'es-1', manifestRevision: 'nav-a', chapter: 8 },
    { workId: 'stormlight-1', editionId: 'es-1', manifestRevision: 'nav-b', chapter: 2 }
  ]
};
const evidence = (overrides = {}) => ({
  evidenceId: 'ev-1', workId: 'mistborn-1', editionId: 'es-1',
  manifestRevision: 'nav-a', chapter: 8, sourceRef: 'epubref:001',
  content: 'Synthetic test evidence.', ...overrides
});

test('accepts evidence at the completed chapter boundary', () => {
  const result = authorizeEvidenceBatch(context, [evidence()]);
  assert.equal(result.evidence.length, 1);
  assert.deepEqual(result.receipt.evidenceIds, ['ev-1']);
  assert.equal(Object.isFrozen(result.evidence[0]), true);
});

test('rejects evidence from a future chapter before it can reach generation', () => {
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ chapter: 9 })]),
    error => error.code === 'EVIDENCE_OUTSIDE_READING_SCOPE');
});

test('rejects evidence from a work absent from the reading context', () => {
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ workId: 'unknown-work' })]),
    error => error.code === 'EVIDENCE_OUTSIDE_READING_SCOPE');
});

test('rejects mismatched edition and navigation manifest', () => {
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ editionId: 'other-edition' })]),
    error => error.code === 'EVIDENCE_OUTSIDE_READING_SCOPE');
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ manifestRevision: 'stale-nav' })]),
    error => error.code === 'EVIDENCE_OUTSIDE_READING_SCOPE');
});

test('keeps progress independent across works', () => {
  const result = authorizeEvidenceBatch(context, [
    evidence(),
    evidence({ evidenceId: 'ev-2', workId: 'stormlight-1', manifestRevision: 'nav-b', chapter: 2 })
  ]);
  assert.deepEqual(result.receipt.evidenceIds, ['ev-1', 'ev-2']);
});

test('rejects duplicate evidence identifiers', () => {
  assert.throws(() => authorizeEvidenceBatch(context, [evidence(), evidence()]),
    error => error.code === 'DUPLICATE_EVIDENCE');
});

test('rejects malformed, empty, oversized and extra-field batches', () => {
  assert.throws(() => authorizeEvidenceBatch(context, []), /INVALID_EVIDENCE_BATCH/);
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ extra: true })]), /INVALID_EVIDENCE/);
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ content: '' })]), /INVALID_EVIDENCE_CONTENT/);
  assert.throws(() => authorizeEvidenceBatch(context, [evidence({ content: 'x'.repeat(12001) })]), /INVALID_EVIDENCE_CONTENT/);
});

test('rejects ambiguous reading contexts and duplicate work progress', () => {
  assert.throws(() => authorizeEvidenceBatch({ revision: 4, progress: [context.progress[0], context.progress[0]] },
    [evidence()]), /INVALID_PROGRESS_ENTRY/);
  assert.throws(() => authorizeEvidenceBatch({ revision: -1, progress: context.progress }, [evidence()]),
    /INVALID_READING_CONTEXT/);
});
