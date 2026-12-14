'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { publishIfProgressCurrent } = require('./atomicAnswerRelease.cjs');

const receipt = Object.freeze({
  readerId: 'reader-1',
  workId: 'work-1',
  editionId: 'edition-1',
  manifestDigest: 'sha256:manifest',
  progressRevision: 7,
  evidenceDigest: 'sha256:evidence',
  decisionId: 'decision-1'
});
const current = {
  readerId: 'reader-1', workId: 'work-1', editionId: 'edition-1',
  manifestDigest: 'sha256:manifest', revision: 7
};

function repository(row, calls = []) {
  return {
    async transaction(callback) {
      calls.push('begin');
      try { return await callback({
        async lockProgressForUpdate(scope) { calls.push(['lock', scope]); return row; },
        async insertAnswer(record) { calls.push(['insert', record]); return { id: 'answer-1' }; }
      }); } finally { calls.push('end'); }
    }
  };
}

const input = {
  authenticatedReaderId: 'reader-1',
  receipt,
  answer: 'Synthetic safe answer',
  idempotencyKey: 'request-1'
};

test('publishes only after locking and matching the exact progress revision', async () => {
  const calls = [];
  const result = await publishIfProgressCurrent({ ...input, repository: repository(current, calls) });
  assert.deepEqual(result, { status: 'published', answerId: 'answer-1' });
  assert.equal(calls[0], 'begin');
  assert.equal(calls[2][0], 'insert');
  assert.equal(calls[3], 'end');
});

test('discards a generated answer when progress advanced during generation', async () => {
  const calls = [];
  const result = await publishIfProgressCurrent({
    ...input, repository: repository({ ...current, revision: 8 }, calls)
  });
  assert.deepEqual(result, { status: 'stale_progress' });
  assert.equal(calls.some((call) => Array.isArray(call) && call[0] === 'insert'), false);
});

test('does not publish when the manifest changed without a matching edition receipt', async () => {
  const result = await publishIfProgressCurrent({
    ...input, repository: repository({ ...current, manifestDigest: 'sha256:changed' })
  });
  assert.deepEqual(result, { status: 'stale_progress' });
});

test('derives reader scope from authenticated identity, not a supplied receipt', async () => {
  await assert.rejects(
    publishIfProgressCurrent({ ...input, authenticatedReaderId: 'reader-2', repository: repository(current) }),
    /does not match authenticated session/
  );
});

test('does not insert when progress row is missing', async () => {
  const calls = [];
  const result = await publishIfProgressCurrent({ ...input, repository: repository(null, calls) });
  assert.deepEqual(result, { status: 'progress_missing' });
  assert.equal(calls.some((call) => Array.isArray(call) && call[0] === 'insert'), false);
});

test('rejects receipt accessors without invoking them', async () => {
  let invoked = false;
  const malicious = { ...receipt };
  Object.defineProperty(malicious, 'progressRevision', {
    enumerable: true, get() { invoked = true; return 7; }
  });
  await assert.rejects(
    publishIfProgressCurrent({ ...input, receipt: malicious, repository: repository(current) }),
    /must not contain accessors/
  );
  assert.equal(invoked, false);
});
