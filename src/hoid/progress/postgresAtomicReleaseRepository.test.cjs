'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createPostgresAtomicReleaseRepository,
  IdempotencyConflictError,
  digestAnswer
} = require('./postgresAtomicReleaseRepository.cjs');

function fakePool(handler) {
  const calls = [];
  return {
    calls,
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          return handler(sql, params);
        },
        release() { calls.push({ sql: 'RELEASE' }); }
      };
    }
  };
}

test('hashes answer content deterministically without storing provider-specific metadata', () => {
  assert.equal(digestAnswer('answer'), digestAnswer('answer'));
  assert.notEqual(digestAnswer('answer'), digestAnswer('different'));
});

test('locks canonical progress and uses the same connection for commit', async () => {
  const pool = fakePool(async (sql) => {
    if (sql.includes('SELECT reader_id')) return { rows: [{
      reader_id: 'r1', work_id: 'w1', edition_id: 'e1',
      manifest_digest: 'm1', revision: '4'
    }] };
    return { rows: [] };
  });
  const repository = createPostgresAtomicReleaseRepository(pool);
  const result = await repository.transaction(async (tx) =>
    tx.lockProgressForUpdate({ readerId: 'r1', workId: 'w1', editionId: 'e1' }));
  assert.equal(result.revision, 4);
  assert.match(pool.calls.find(x => x.sql.includes('SELECT reader_id')).sql, /FOR UPDATE/);
  assert.equal(pool.calls.at(-2).sql, 'COMMIT');
  assert.equal(pool.calls.at(-1).sql, 'RELEASE');
});

test('inserts the answer with an idempotency uniqueness boundary', async () => {
  const pool = fakePool(async (sql) => {
    if (sql.includes('INSERT INTO hoid_answers')) return { rows: [{ answer_id: '22' }] };
    return { rows: [] };
  });
  const repository = createPostgresAtomicReleaseRepository(pool);
  const id = await repository.transaction(tx => tx.insertAnswer({
    readerId: 'r', workId: 'w', editionId: 'e', progressRevision: 1,
    manifestDigest: 'm', evidenceDigest: 'ev', decisionId: 'd',
    idempotencyKey: 'k', answer: 'safe'
  }));
  assert.equal(id.id, '22');
  assert.match(pool.calls.find(x => x.sql.includes('INSERT INTO hoid_answers')).sql, /ON CONFLICT/);
});

test('rolls back and releases the client when a transaction fails', async () => {
  const pool = fakePool(async (sql) => {
    if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
    throw new Error('unexpected query: ' + sql);
  });
  const repository = createPostgresAtomicReleaseRepository(pool);
  await assert.rejects(repository.transaction(async () => { throw new Error('callback failure'); }), /callback failure/);
  assert.ok(pool.calls.some(x => x.sql === 'ROLLBACK'));
  assert.ok(pool.calls.some(x => x.sql === 'RELEASE'));
});

test('rejects a pool without connect', () => {
  assert.throws(() => createPostgresAtomicReleaseRepository({}), /connect/);
});

test('exposes an explicit idempotency conflict error type', () => {
  assert.ok(new IdempotencyConflictError() instanceof Error);
});
