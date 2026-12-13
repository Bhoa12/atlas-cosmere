'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCrossWorkAuthorization } = require('./crossWorkAuthorization.cjs');

const scopeA = { workId: 'work-a', editionId: 'ed-a', manifestRevision: 'm1' };
const scopeB = { workId: 'work-b', editionId: 'ed-b', manifestRevision: 'm2' };
const receipt = scope => ({ readerId: 'reader-1', ...scope, revision: 3, completedThroughChapter: 8, issuedAt: 1797120000, signature: 'opaque-test-signature' });
const evidence = scope => ({ id: 'ev-' + scope.workId, ...scope, chapterStart: 2, chapterEnd: 7 });
function setup(port) {
  const calls = [];
  const service = createCrossWorkAuthorization({
    authorizeWork: async input => {
      calls.push(input.scope.workId);
      return port ? port(input) : { allowed: true, progressRevision: 3, records: [evidence(input.scope)] };
    }
  });
  return { service, calls };
}

test('authorizes every work independently and preserves work grouping', async () => {
  const { service, calls } = setup();
  const result = await service.authorize({
    plan: [scopeA, scopeB],
    receipts: { 'work-a': receipt(scopeA), 'work-b': receipt(scopeB) },
    authenticatedReaderId: 'reader-1'
  });
  assert.equal(result.allowed, true);
  assert.deepEqual(calls, ['work-a', 'work-b']);
  assert.deepEqual(result.works.map(x => x.workId), ['work-a', 'work-b']);
  assert.equal(result.records.length, 2);
});

test('rejects a missing receipt before invoking any work authorizer', async () => {
  const { service, calls } = setup();
  const result = await service.authorize({ plan: [scopeA, scopeB], receipts: { 'work-a': receipt(scopeA) }, authenticatedReaderId: 'reader-1' });
  assert.equal(result.code, 'MISSING_OR_MISMATCHED_WORK_RECEIPT');
  assert.equal(calls.length, 0);
});

test('rejects a receipt borrowed from another work', async () => {
  const { service, calls } = setup();
  const result = await service.authorize({ plan: [scopeA, scopeB], receipts: { 'work-a': receipt(scopeA), 'work-b': receipt(scopeA) }, authenticatedReaderId: 'reader-1' });
  assert.equal(result.allowed, false);
  assert.equal(calls.length, 1);
});

test('fails closed as a whole when one work is denied', async () => {
  const { service } = setup(({ scope }) => scope.workId === 'work-a'
    ? { allowed: true, records: [evidence(scope)] }
    : { allowed: false, records: [] });
  const result = await service.authorize({ plan: [scopeA, scopeB], receipts: { 'work-a': receipt(scopeA), 'work-b': receipt(scopeB) }, authenticatedReaderId: 'reader-1' });
  assert.equal(result.code, 'WORK_NOT_AUTHORIZED');
  assert.deepEqual(result.records, []);
});

test('rejects records returned under another work scope', async () => {
  const { service } = setup(({ scope }) => ({ allowed: true, records: [evidence(scopeA)] }));
  const result = await service.authorize({ plan: [scopeA, scopeB], receipts: { 'work-a': receipt(scopeA), 'work-b': receipt(scopeB) }, authenticatedReaderId: 'reader-1' });
  assert.equal(result.code, 'CROSS_WORK_RECORD_LEAK');
  assert.deepEqual(result.records, []);
});

test('rejects duplicate work scopes and unexpected receipt scopes', async () => {
  const { service, calls } = setup();
  const duplicate = await service.authorize({ plan: [scopeA, scopeA], receipts: { 'work-a': receipt(scopeA) }, authenticatedReaderId: 'reader-1' });
  const extra = await service.authorize({ plan: [scopeA], receipts: { 'work-a': receipt(scopeA), 'work-b': receipt(scopeB) }, authenticatedReaderId: 'reader-1' });
  assert.equal(duplicate.code, 'INVALID_OR_DUPLICATE_WORK_PLAN');
  assert.equal(extra.code, 'UNEXPECTED_RECEIPT_SCOPE');
  assert.equal(calls.length, 0);
});

test('binds every receipt to the authenticated reader', async () => {
  const { service, calls } = setup();
  const result = await service.authorize({ plan: [scopeA], receipts: { 'work-a': receipt(scopeA) }, authenticatedReaderId: 'reader-2' });
  assert.equal(result.code, 'MISSING_OR_MISMATCHED_WORK_RECEIPT');
  assert.equal(calls.length, 0);
});

test('does not trust caller mutation while an earlier work is awaiting', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const mutable = receipt(scopeB);
  const seen = [];
  const service = createCrossWorkAuthorization({ authorizeWork: async ({ scope, receipt: safeReceipt }) => {
    seen.push([scope.workId, safeReceipt.workId]);
    if (scope.workId === 'work-a') await wait;
    return { allowed: true, records: [evidence(scope)] };
  }});
  const pending = service.authorize({ plan: [scopeA, scopeB], receipts: { 'work-a': receipt(scopeA), 'work-b': mutable }, authenticatedReaderId: 'reader-1' });
  await new Promise(resolve => setImmediate(resolve));
  mutable.workId = 'work-a';
  release();
  const result = await pending;
  assert.equal(result.allowed, true);
  assert.deepEqual(seen, [['work-a', 'work-a'], ['work-b', 'work-b']]);
});

test('fails closed when a downstream authorizer throws', async () => {
  const { service } = setup(() => { throw new Error('registry unavailable'); });
  const result = await service.authorize({ plan: [scopeA], receipts: { 'work-a': receipt(scopeA) }, authenticatedReaderId: 'reader-1' });
  assert.equal(result.code, 'WORK_AUTHORIZATION_UNAVAILABLE');
  assert.deepEqual(result.records, []);
});
