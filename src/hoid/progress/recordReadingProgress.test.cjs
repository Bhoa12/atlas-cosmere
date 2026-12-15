'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { recordReadingProgress } = require('./recordReadingProgress.cjs');

const input = () => ({
  bookId: 'the-final-empire',
  editionId: 'private-epub-v1',
  manifestRevision: 'manifest-abc',
  chapterOrdinal: 12,
  expectedRevision: 4
});

function ports(overrides = {}) {
  return {
    getAuthenticatedReaderId: async () => 'reader-1',
    getVerifiedEdition: async () => ({ status: 'verified', manifestRevision: 'manifest-abc', chapterCount: 40 }),
    compareAndAdvance: async () => ({ status: 'advanced', revision: 5 }),
    ...overrides
  };
}

test('advances only after server identity, verified edition and atomic store agree', async () => {
  assert.deepEqual(await recordReadingProgress(input(), ports()), { status: 'advanced', revision: 5 });
});

test('does not accept a reader id supplied by the client', async () => {
  const request = { ...input(), readerId: 'victim' };
  assert.equal((await recordReadingProgress(request, ports())).code, 'INVALID_REQUEST');
});

test('rejects unauthenticated callers', async () => {
  assert.equal((await recordReadingProgress(input(), ports({ getAuthenticatedReaderId: async () => null }))).code, 'UNAUTHENTICATED');
});

test('rejects unverified or mismatched editions', async () => {
  const result = await recordReadingProgress(input(), ports({
    getVerifiedEdition: async () => ({ status: 'verified', manifestRevision: 'other', chapterCount: 40 })
  }));
  assert.equal(result.code, 'EDITION_NOT_VERIFIED');
});

test('rejects chapter ordinals outside the verified edition', async () => {
  const request = { ...input(), chapterOrdinal: 40 };
  assert.equal((await recordReadingProgress(request, ports())).code, 'INVALID_REQUEST');
});

test('rejects stale concurrent updates', async () => {
  assert.equal((await recordReadingProgress(input(), ports({
    compareAndAdvance: async () => ({ status: 'conflict' })
  }))).code, 'PROGRESS_CONFLICT');
});

test('rejects unconfirmed persistence', async () => {
  assert.equal((await recordReadingProgress(input(), ports({
    compareAndAdvance: async () => ({ status: 'advanced', revision: 4 })
  }))).code, 'PERSISTENCE_UNCONFIRMED');
});

test('fails closed when an authority port throws', async () => {
  assert.equal((await recordReadingProgress(input(), ports({
    getVerifiedEdition: async () => { throw new Error('offline'); }
  }))).code, 'AUTHORITY_UNAVAILABLE');
});

test('does not execute accessor properties on request objects', async () => {
  const request = input();
  Object.defineProperty(request, 'chapterOrdinal', { enumerable: true, get() { throw new Error('must not run'); } });
  assert.equal((await recordReadingProgress(request, ports())).code, 'INVALID_REQUEST');
});
