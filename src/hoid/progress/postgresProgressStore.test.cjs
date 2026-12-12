'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPostgresProgressStore } = require('./postgresProgressStore.cjs');

test('uses parameterized SQL for reads and returns null for missing readers', async () => {
  const calls = [];
  const store = createPostgresProgressStore({ query: async (...args) => {
    calls.push(args);
    return { rows: [] };
  }});
  assert.equal(await store.get('reader-1'), null);
  assert.match(calls[0][0], /WHERE reader_id = \$1/);
  assert.deepEqual(calls[0][1], ['reader-1']);
});

test('compare-and-swap uses one atomic conditional insert/update statement', async () => {
  let captured;
  const store = createPostgresProgressStore({ query: async (sql, params) => {
    captured = { sql, params };
    return { rows: [{ reader_id: 'reader-1' }] };
  }});
  const envelope = { payload: { revision: 1 }, signature: 'opaque' };
  assert.equal(await store.compareAndSwap('reader-1', 0, envelope), true);
  assert.match(captured.sql, /WITH updated AS/);
  assert.match(captured.sql, /UPDATE hoid_reader_progress/);
  assert.match(captured.sql, /AND revision = \$4/);
  assert.match(captured.sql, /AND \$4 > 0/);
  assert.match(captured.sql, /INSERT INTO hoid_reader_progress/);
  assert.match(captured.sql, /WHERE \$4 = 0/);
  assert.match(captured.sql, /ON CONFLICT \(reader_id\) DO NOTHING/);
  assert.equal((captured.sql.match(/\$4/g) || []).length, 3);
  assert.deepEqual(captured.params, ['reader-1', 1, JSON.stringify(envelope), 0]);
});

test('reports CAS conflict when PostgreSQL returns no row', async () => {
  const store = createPostgresProgressStore({ query: async () => ({ rows: [] }) });
  assert.equal(await store.compareAndSwap('reader-1', 4, { payload: { revision: 5 } }), false);
});

test('rejects invalid identifiers and malformed query adapters', async () => {
  const store = createPostgresProgressStore({ query: async () => ({ rows: [] }) });
  await assert.rejects(() => store.get(''), /readerId/);
  await assert.rejects(() => store.compareAndSwap('reader-1', -1, {}), /Invalid/);
  assert.throws(() => createPostgresProgressStore({}), /query function/);
});
