'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { recordAuthoritativeProgress } = require('./recordAuthoritativeProgress.cjs');

const digest = 'a'.repeat(64);
const input = {
  workId: 'mistborn-era-1', editionId: 'edition-en-1',
  manifestDigest: digest, ordinal: 12, expectedRevision: 4
};
const catalog = {
  async resolveEdition() {
    return { workId: input.workId, editionId: input.editionId, manifestDigest: digest, maxOrdinal: 40 };
  }
};
const store = {
  async compareAndAdvance(value) {
    assert.equal(value.expectedRevision, 4);
    return { status: 'advanced', revision: 5 };
  }
};

test('records only a catalog-verified position with a newer revision', async () => {
  const result = await recordAuthoritativeProgress(input, { catalog, store, getAuthenticatedReaderId: async () => 'reader-1' });
  assert.equal(result.status, 'recorded');
  assert.equal(result.revision, 5);
});

test('rejects a client position outside the verified edition', async () => {
  const result = await recordAuthoritativeProgress({ ...input, ordinal: 41 }, { catalog, store, getAuthenticatedReaderId: async () => 'reader-1' });
  assert.equal(result.code, 'EDITION_OR_POSITION_NOT_VERIFIED');
});

test('rejects an edition manifest mismatch', async () => {
  const result = await recordAuthoritativeProgress({ ...input, manifestDigest: 'b'.repeat(64) }, { catalog, store, getAuthenticatedReaderId: async () => 'reader-1' });
  assert.equal(result.code, 'EDITION_OR_POSITION_NOT_VERIFIED');
});

test('fails closed on a stale concurrent update', async () => {
  const result = await recordAuthoritativeProgress(input, {
    catalog, getAuthenticatedReaderId: async () => 'reader-1', store: { async compareAndAdvance() { return { status: 'conflict' }; } }
  });
  assert.equal(result.code, 'PROGRESS_CONFLICT');
});

test('does not trust an adapter that fails to confirm persistence', async () => {
  const result = await recordAuthoritativeProgress(input, {
    catalog, getAuthenticatedReaderId: async () => 'reader-1', store: { async compareAndAdvance() { return { status: 'advanced', revision: 4 }; } }
  });
  assert.equal(result.code, 'PERSISTENCE_UNCONFIRMED');
});

test('rejects unknown fields instead of silently accepting client authority', async () => {
  const result = await recordAuthoritativeProgress({ ...input, readerId: 'attacker', isAdmin: true }, { catalog, store, getAuthenticatedReaderId: async () => 'reader-1' });
  assert.equal(result.code, 'INVALID_REQUEST');
});

test('fails closed when the catalog is unavailable', async () => {
  const result = await recordAuthoritativeProgress(input, {
    catalog: { async resolveEdition() { throw new Error('offline'); } }, store, getAuthenticatedReaderId: async () => 'reader-1'
  });
  assert.equal(result.code, 'CATALOG_UNAVAILABLE');
});

test('fails closed when the persistence adapter is unavailable', async () => {
  const result = await recordAuthoritativeProgress(input, { catalog, getAuthenticatedReaderId: async () => 'reader-1' });
  assert.equal(result.code, 'AUTHORITY_UNAVAILABLE');
});
