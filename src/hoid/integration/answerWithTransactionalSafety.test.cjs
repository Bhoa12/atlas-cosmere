'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { answerWithTransactionalSafety } = require('./answerWithTransactionalSafety.cjs');

function adapters(overrides = {}) {
  const snapshot = Object.freeze({
    workId: 'work-test', editionId: 'edition-test',
    revision: 4, completedThrough: 12
  });
  return {
    readProgress: async () => snapshot,
    retrieveEvidence: async () => [{ id: 'e1' }],
    authorizeEvidence: async items => items,
    generateAnswer: async () => ({ answer: 'Respuesta sintética', claims: [{ id: 'c1' }] }),
    reviewAnswer: async () => ({
      allow: true, complete: true, spoilerFree: true, claimsSupported: true
    }),
    publishAnswerIfCurrent: async () => ({ published: true, publicationId: 'p1' }),
    ...overrides
  };
}
const input = { query: 'consulta sintética', workId: 'work-test', editionId: 'edition-test' };

test('awaits transactional publisher and reports success only after commit confirmation', async () => {
  let committed = false;
  const result = await answerWithTransactionalSafety(input, adapters({
    publishAnswerIfCurrent: async () => {
      await Promise.resolve();
      committed = true;
      return { published: true, publicationId: 'p1' };
    }
  }));
  assert.equal(committed, true);
  assert.equal(result.status, 'published');
});

test('blocks stale progress reported by the atomic adapter', async () => {
  const result = await answerWithTransactionalSafety(input, adapters({
    publishAnswerIfCurrent: async () => ({ published: false, reason: 'stale_progress' })
  }));
  assert.equal(result.status, 'blocked');
  assert.equal(result.stage, 'publication');
});

test('does not claim publication when commit outcome rejects or is unknown', async () => {
  const result = await answerWithTransactionalSafety(input, adapters({
    publishAnswerIfCurrent: async () => { throw new Error('commit outcome unknown'); }
  }));
  assert.equal(result.status, 'blocked');
  assert.equal(result.reason, 'publication_failed_or_commit_unknown');
});

test('never calls publisher after a failed spoiler review', async () => {
  let called = false;
  const result = await answerWithTransactionalSafety(input, adapters({
    reviewAnswer: async () => ({
      allow: false, complete: true, spoilerFree: false, claimsSupported: true
    }),
    publishAnswerIfCurrent: async () => { called = true; return { published: true }; }
  }));
  assert.equal(result.status, 'blocked');
  assert.equal(called, false);
});
