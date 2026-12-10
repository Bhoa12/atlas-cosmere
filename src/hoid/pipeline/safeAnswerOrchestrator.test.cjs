'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { answerSafely, authorizeEvidence } = require('./safeAnswerOrchestrator.cjs');

const progress = {
  workId: 'mistborn-final-empire',
  editionId: 'edition-a',
  completedThrough: 8,
  revision: 'progress-17'
};
const allowed = {
  evidenceId: 'ev-7',
  status: 'retrievable',
  workId: progress.workId,
  editionId: progress.editionId,
  fromChapter: 7,
  toChapter: 8,
  locator: 'chapter-8.xhtml#p4',
  content: 'Synthetic evidence for tests only.'
};
const deps = (overrides = {}) => ({
  getProgress: async () => progress,
  retrieve: async () => [allowed],
  generate: async () => ({ answer: 'A supported explanation.', citationIds: ['ev-7'] }),
  classifySpoilers: async () => ({ safe: true }),
  ...overrides
});

test('publishes only with authorized evidence, valid citations and safe review', async () => {
  const result = await answerSafely({ question: 'Explain this scene' }, deps());
  assert.equal(result.status, 'published');
  assert.deepEqual(result.citations, ['ev-7']);
});

test('blocks evidence beyond reader progress', () => {
  assert.equal(authorizeEvidence({ ...allowed, toChapter: 9 }, progress), false);
});

test('blocks when retrieval has no authorized evidence', async () => {
  const result = await answerSafely({ question: 'Explain' }, deps({ retrieve: async () => [{ ...allowed, toChapter: 9 }] }));
  assert.equal(result.code, 'NO_AUTHORIZED_EVIDENCE');
});

test('blocks unsupported citation ids', async () => {
  const result = await answerSafely({ question: 'Explain' }, deps({
    generate: async () => ({ answer: 'Claim.', citationIds: ['future-chapter'] })
  }));
  assert.equal(result.code, 'UNSUPPORTED_CITATION');
});

test('blocks uncertain or negative spoiler review', async () => {
  const result = await answerSafely({ question: 'Explain' }, deps({
    classifySpoilers: async () => ({ safe: false })
  }));
  assert.equal(result.code, 'SPOILER_REVIEW_FAILED');
});

test('rechecks progress after generation and blocks stale output', async () => {
  let calls = 0;
  const result = await answerSafely({ question: 'Explain' }, deps({
    getProgress: async () => (++calls === 1 ? progress : { ...progress, revision: 'progress-18' })
  }));
  assert.equal(result.code, 'PROGRESS_CHANGED');
});

test('fails closed when a dependency throws', async () => {
  const result = await answerSafely({ question: 'Explain' }, deps({
    classifySpoilers: async () => { throw new Error('classifier unavailable'); }
  }));
  assert.equal(result.code, 'DEPENDENCY_FAILURE');
});

test('does not publish an empty or malformed request', async () => {
  const result = await answerSafely({ question: '   ' }, deps());
  assert.equal(result.code, 'INVALID_REQUEST');
});
