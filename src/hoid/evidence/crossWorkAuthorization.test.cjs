'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCrossWorkAuthorization } = require('./crossWorkAuthorization.cjs');

const a = { workId: 'work-a', editionId: 'ed-a', manifestRevision: 'm1' };
const b = { workId: 'work-b', editionId: 'ed-b', manifestRevision: 'm2' };
const receipt = scope => ({ readerId: 'reader-1', ...scope, revision: 3, completedThroughChapter: 8, issuedAt: 1797120000, signature: 'opaque-test-signature' });
const evidence = (scope, end = 7) => ({ id: 'ev-' + scope.workId, ...scope, chapterStart: 2, chapterEnd: end });
const request = (plan = [a, b], receipts = { 'work-a': receipt(a), 'work-b': receipt(b) }, reader = 'reader-1') => ({ plan, receipts, authenticatedReaderId: reader });
function service(port) { return createCrossWorkAuthorization({ authorizeWork: port || (async ({ scope }) => ({ allowed: true, progressRevision: 3, records: [evidence(scope)] })) }); }

test('authorizes independently scoped works and preserves grouping', async () => {
  const result = await service().authorize(request());
  assert.equal(result.allowed, true);
  assert.deepEqual(result.works.map(x => x.workId), ['work-a', 'work-b']);
  assert.equal(result.records.length, 2);
});
test('rejects all receipts before the first await when one is missing', async () => {
  let calls = 0;
  const result = await service(async () => { calls++; return { allowed: true, records: [] }; })
    .authorize(request([a, b], { 'work-a': receipt(a) }));
  assert.equal(result.code, 'MISSING_WORK_RECEIPT');
  assert.equal(calls, 0);
});
test('rejects numeric receipt fields only when malformed, not merely non-string', async () => {
  const result = await service().authorize(request([a], { 'work-a': receipt(a) }));
  assert.equal(result.allowed, true);
  const bad = { ...receipt(a), revision: '3' };
  assert.equal((await service().authorize(request([a], { 'work-a': bad }))).code, 'INVALID_WORK_RECEIPT');
});
test('rejects a receipt borrowed from another work before authorization', async () => {
  let calls = 0;
  const result = await service(async () => { calls++; return { allowed: true, records: [] }; })
    .authorize(request([a, b], { 'work-a': receipt(a), 'work-b': receipt(a) }));
  assert.equal(result.code, 'MISSING_OR_MISMATCHED_WORK_RECEIPT');
  assert.equal(calls, 0);
});
test('fails closed as a whole when one work is denied', async () => {
  const result = await service(async ({ scope }) => scope.workId === 'work-a'
    ? { allowed: true, records: [evidence(scope)] } : { allowed: false, records: [] }).authorize(request());
  assert.equal(result.code, 'WORK_NOT_AUTHORIZED');
  assert.deepEqual(result.records, []);
});
test('rejects cross-work evidence', async () => {
  const result = await service(async () => ({ allowed: true, records: [evidence(a)] })).authorize(request());
  assert.equal(result.code, 'CROSS_SCOPE_OR_UNAUTHORIZED_CHAPTER_RECORD');
  assert.deepEqual(result.records, []);
});
test('rejects chapters beyond the corresponding work receipt', async () => {
  const result = await service(async ({ scope }) => ({ allowed: true, records: [evidence(scope, 9)] }))
    .authorize(request([a], { 'work-a': receipt(a) }));
  assert.equal(result.code, 'CROSS_SCOPE_OR_UNAUTHORIZED_CHAPTER_RECORD');
});
test('rejects duplicate plans and unexpected receipt scopes distinctly', async () => {
  const duplicate = await service().authorize(request([a, a], { 'work-a': receipt(a) }));
  const extra = await service().authorize(request([a], { 'work-a': receipt(a), 'work-b': receipt(b) }));
  assert.equal(duplicate.code, 'INVALID_OR_DUPLICATE_WORK_PLAN');
  assert.equal(extra.code, 'UNEXPECTED_RECEIPT_SCOPE');
});
test('binds every receipt to the authenticated reader', async () => {
  const result = await service().authorize(request([a], { 'work-a': receipt(a) }, 'reader-2'));
  assert.equal(result.code, 'MISSING_OR_MISMATCHED_WORK_RECEIPT');
});
test('snapshots receipt inputs before awaiting and freezes returned nested records', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const mutable = receipt(b);
  const seen = [];
  const s = service(async ({ scope, receipt: safe }) => {
    seen.push([scope.workId, safe.workId]);
    if (scope.workId === 'work-a') await gate;
    return { allowed: true, records: [evidence(scope)] };
  });
  const pending = s.authorize(request([a, b], { 'work-a': receipt(a), 'work-b': mutable }));
  await new Promise(resolve => setImmediate(resolve));
  mutable.workId = 'work-a';
  release();
  const result = await pending;
  assert.equal(result.allowed, true);
  assert.deepEqual(seen, [['work-a', 'work-a'], ['work-b', 'work-b']]);
  assert.equal(Object.isFrozen(result.records[0]), true);
});
test('rejects malformed objects and fails closed on authorizer errors', async () => {
  const circular = {}; circular.self = circular;
  const malformed = await service(async () => ({ allowed: true, records: [circular] })).authorize(request([a], { 'work-a': receipt(a) }));
  const thrown = await service(async () => { throw new Error('unavailable'); }).authorize(request([a], { 'work-a': receipt(a) }));
  assert.equal(malformed.code, 'INVALID_EVIDENCE_RECORD');
  assert.equal(thrown.code, 'WORK_AUTHORIZATION_UNAVAILABLE');
});
