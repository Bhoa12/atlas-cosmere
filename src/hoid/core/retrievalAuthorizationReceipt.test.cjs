'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRetrievalAuthorizationReceipt } = require('./retrievalAuthorizationReceipt.cjs');

const request = Object.freeze({
  requestId: 'req-1',
  workId: 'work-a',
  editionId: 'edition-1',
  manifestRevision: 'manifest-4',
  progressRevision: 'progress-9',
  completedThroughOrdinal: 8
});

const evidence = (overrides = {}) => ({
  evidenceId: 'ev-1',
  workId: 'work-a',
  editionId: 'edition-1',
  manifestRevision: 'manifest-4',
  chapterId: 'chapter-8',
  chapterOrdinal: 8,
  sourceRevision: 'source-2',
  ...overrides
});

const retrieval = (items = [evidence()], overrides = {}) => ({
  status: 'ok',
  progressRevision: 'progress-9',
  evidence: items,
  ...overrides
});

test('accepts evidence inside the exact authorized reading scope', () => {
  const result = createRetrievalAuthorizationReceipt({ request, retrieval: retrieval() });
  assert.equal(result.status, 'ok');
  assert.equal(result.receipt.evidence.length, 1);
});

test('rejects a stale progress revision', () => {
  const result = createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval(undefined, { progressRevision: 'progress-8' })
  });
  assert.equal(result.code, 'STALE_PROGRESS_REVISION');
});

test('rejects evidence beyond the completed chapter', () => {
  const result = createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([evidence({ chapterOrdinal: 9 })])
  });
  assert.equal(result.code, 'FUTURE_EVIDENCE');
});

test('rejects evidence from another work or edition', () => {
  for (const patch of [{ workId: 'work-b' }, { editionId: 'edition-2' },
    { manifestRevision: 'manifest-5' }]) {
    const result = createRetrievalAuthorizationReceipt({
      request, retrieval: retrieval([evidence(patch)])
    });
    assert.equal(result.code, 'EVIDENCE_SCOPE_MISMATCH');
  }
});

test('rejects duplicate evidence identifiers', () => {
  const result = createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([evidence(), evidence({ chapterId: 'chapter-7' })])
  });
  assert.equal(result.code, 'DUPLICATE_EVIDENCE');
});

test('rejects empty or failed retrieval', () => {
  assert.equal(createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([])
  }).code, 'RETRIEVAL_NOT_AUTHORIZED');
  assert.equal(createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval(undefined, { status: 'abstain' })
  }).code, 'RETRIEVAL_NOT_AUTHORIZED');
});

test('rejects malformed evidence and invalid reading scope', () => {
  assert.equal(createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([{ evidenceId: 'x' }])
  }).code, 'MALFORMED_EVIDENCE');
  assert.equal(createRetrievalAuthorizationReceipt({
    request: { ...request, completedThroughOrdinal: -1 }, retrieval: retrieval()
  }).code, 'INVALID_READING_SCOPE');
});

test('receipt is detached from mutable retrieval data and deeply frozen', () => {
  const source = evidence();
  const result = createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([source])
  });
  source.chapterOrdinal = 1;
  assert.equal(result.receipt.evidence[0].chapterOrdinal, 8);
  assert.equal(Object.isFrozen(result.receipt), true);
  assert.equal(Object.isFrozen(result.receipt.evidence), true);
  assert.equal(Object.isFrozen(result.receipt.evidence[0]), true);
});

test('does not expose evidence summaries or source text', () => {
  const source = evidence({ summary: 'private text', excerpt: 'protected passage' });
  const result = createRetrievalAuthorizationReceipt({
    request, retrieval: retrieval([source])
  });
  assert.equal(Object.hasOwn(result.receipt.evidence[0], 'summary'), false);
  assert.equal(Object.hasOwn(result.receipt.evidence[0], 'excerpt'), false);
});
