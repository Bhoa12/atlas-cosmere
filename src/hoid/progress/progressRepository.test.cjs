'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createProgressRepository, PROGRESS_REPOSITORY_ERRORS } = require('./progressRepository.cjs');

function memoryStore() {
  const values = new Map();
  return {
    async get(id) { return values.get(id) || null; },
    async compareAndSwap(id, expected, next) {
      const current = values.get(id);
      const revision = current ? current.payload.revision : 0;
      if (revision !== expected) return false;
      values.set(id, next);
      return true;
    }
  };
}

function envelope(revision, chapter = 0, readerId = 'reader-1') {
  return {
    payload: {
      readerId, revision, issuedAt: '2026-12-12T18:00:00.000Z',
      works: [{ workId: 'work-a', editionId: 'edition-a',
        manifestRevision: 'manifest-1', completedThroughChapter: chapter }]
    },
    signature: 'test-signature'
  };
}

test('reads no progress as an explicit empty state', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => true });
  assert.deepEqual(await repo.read('reader-1'), { ok: true, snapshot: null });
});

test('accepts a signed initial snapshot and returns an immutable copy', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => true });
  const result = await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: envelope(1, 3) });
  assert.equal(result.ok, true);
  assert.equal(result.snapshot.works[0].completedThroughChapter, 3);
  assert.equal(Object.isFrozen(result.snapshot.works[0]), true);
});

test('rejects invalid signatures without writing', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => false });
  const result = await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: envelope(1) });
  assert.equal(result.code, PROGRESS_REPOSITORY_ERRORS.UNVERIFIED);
  assert.deepEqual(await repo.read('reader-1'), { ok: true, snapshot: null });
});

test('rejects mismatched reader identity and malformed work records', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => true });
  assert.equal((await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: envelope(1, 0, 'other') })).code,
    PROGRESS_REPOSITORY_ERRORS.INVALID);
  const malformed = envelope(1);
  malformed.payload.works[0].completedThroughChapter = -1;
  assert.equal((await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: malformed })).code,
    PROGRESS_REPOSITORY_ERRORS.INVALID);
});

test('rejects stale expected revisions and non-monotonic revisions', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => true });
  await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: envelope(1) });
  assert.equal((await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: envelope(2) })).code,
    PROGRESS_REPOSITORY_ERRORS.CONFLICT);
  assert.equal((await repo.write({ readerId: 'reader-1', expectedRevision: 1, envelope: envelope(3) })).code,
    PROGRESS_REPOSITORY_ERRORS.CONFLICT);
});

test('fails closed when stored data no longer verifies', async () => {
  const store = memoryStore();
  await store.compareAndSwap('reader-1', 0, envelope(1));
  const repo = createProgressRepository({ store, verifyEnvelope: async () => false });
  assert.equal((await repo.read('reader-1')).code, PROGRESS_REPOSITORY_ERRORS.UNVERIFIED);
});

test('rejects duplicate work identifiers', async () => {
  const repo = createProgressRepository({ store: memoryStore(), verifyEnvelope: async () => true });
  const invalid = envelope(1);
  invalid.payload.works.push({ ...invalid.payload.works[0] });
  assert.equal((await repo.write({ readerId: 'reader-1', expectedRevision: 0, envelope: invalid })).code,
    PROGRESS_REPOSITORY_ERRORS.INVALID);
});
