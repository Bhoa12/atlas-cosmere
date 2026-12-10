'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSqlReleaseStore } = require('./sqlReleaseStore');

const payload = {
  answer: 'Synthetic answer',
  receipt: { workId: 'work-a', editionId: 'edition-a', progressRevision: 7 },
  expectedProgress: {
    workId: 'work-a', editionId: 'edition-a', revision: 7, completedThrough: 12
  }
};

function fixture({ revision = 7, completedThrough = 12, failInsert = false } = {}) {
  const calls = [];
  const withTransaction = async callback => callback({
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith('SELECT')) {
        return { rows: [{
          work_id: 'work-a', edition_id: 'edition-a',
          revision, completed_through: completedThrough
        }] };
      }
      if (sql.startsWith('INSERT')) {
        if (failInsert) throw new Error('synthetic_insert_failure');
        return { rows: [{ id: 'publication-1' }] };
      }
      throw new Error('unexpected_query');
    }
  });
  return { calls, store: createSqlReleaseStore({ withTransaction }) };
}

test('SQL release locks and checks the exact progress before inserting', async () => {
  const f = fixture();
  const result = await f.store.publishAnswerIfCurrent(payload);
  assert.deepEqual(result, { published: true, publicationId: 'publication-1' });
  assert.equal(f.calls.length, 2);
  assert.match(f.calls[0].sql, /FOR UPDATE/);
  assert.match(f.calls[1].sql, /INSERT INTO hoid_answer_publications/);
  assert.equal(f.calls[1].params[2], 7);
});

test('SQL release refuses stale progress and never inserts', async () => {
  const f = fixture({ revision: 8, completedThrough: 5 });
  const result = await f.store.publishAnswerIfCurrent(payload);
  assert.deepEqual(result, { published: false, reason: 'stale_progress' });
  assert.equal(f.calls.length, 1);
});

test('SQL release reports transaction failure without claiming publication', async () => {
  const f = fixture({ failInsert: true });
  const result = await f.store.publishAnswerIfCurrent(payload);
  assert.deepEqual(result, { published: false, reason: 'transaction_failed' });
  assert.equal(f.calls.length, 2);
});

test('SQL release rejects malformed payload before opening a transaction', async () => {
  let opened = false;
  const store = createSqlReleaseStore({
    async withTransaction(callback) {
      opened = true;
      return callback({ query: async () => ({ rows: [] }) });
    }
  });
  const result = await store.publishAnswerIfCurrent({ ...payload, answer: ' ' });
  assert.deepEqual(result, { published: false, reason: 'invalid_payload' });
  assert.equal(opened, false);
});
