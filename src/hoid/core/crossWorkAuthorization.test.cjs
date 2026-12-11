'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeCrossWorkEvidence, snapshotJson } = require('./crossWorkAuthorization');

const receipt = (workId, evidenceIds = ['e1']) => ({
  status: 'authorized', workId, editionId: 'edition-1',
  manifestRevision: 'manifest-1', progressRevision: 3, evidenceIds
});
const request = (requestedWorkIds = ['a', 'b'], receipts = [receipt('a'), receipt('b', ['e2'])]) =>
  ({ requestedWorkIds, receipts });

test('authorizes exactly the requested works independently and freezes output', () => {
  const result = authorizeCrossWorkEvidence(request());
  assert.equal(result.status, 'authorized');
  assert.deepEqual(result.works.map((w) => w.workId), ['a', 'b']);
  assert.equal(Object.isFrozen(result.works[0].evidenceIds), true);
});
test('abstains when one work has no receipt', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a', 'b'], [receipt('a')])).code, 'INVALID_SCOPE');
});
test('abstains on an unaccepted receipt', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a'], [{ ...receipt('a'), status: 'rejected' }])).code, 'INVALID_RECEIPT');
});
test('rejects duplicate requested works', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a', 'a'], [receipt('a'), receipt('a')])).code, 'INVALID_WORK_SET');
});
test('rejects extra or substituted works', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a', 'b'], [receipt('a'), receipt('c')])).code, 'WORK_SCOPE_MISMATCH');
});
test('rejects duplicate evidence identifiers', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a'], [receipt('a', ['e1', 'e1'])])).code, 'DUPLICATE_EVIDENCE');
});
test('rejects malformed progress revisions', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a'], [{ ...receipt('a'), progressRevision: -1 }])).code, 'INVALID_RECEIPT');
});
test('rejects empty evidence sets', () => {
  assert.equal(authorizeCrossWorkEvidence(request(['a'], [receipt('a', [])])).code, 'INVALID_RECEIPT');
});
test('rejects blank work identifiers', () => {
  assert.equal(authorizeCrossWorkEvidence(request([' '], [receipt(' ')])).code, 'INVALID_WORK_SET');
});
test('rejects proxies before invoking traps', () => {
  let invoked = false;
  const proxy = new Proxy({}, { get() { invoked = true; throw new Error('trap'); } });
  assert.equal(authorizeCrossWorkEvidence(proxy).code, 'INVALID_INPUT');
  assert.equal(invoked, false);
});
test('rejects accessors without executing them', () => {
  let invoked = false;
  const input = {};
  Object.defineProperty(input, 'requestedWorkIds', { enumerable: true, get() { invoked = true; return ['a']; } });
  input.receipts = [receipt('a')];
  assert.equal(authorizeCrossWorkEvidence(input).code, 'INVALID_INPUT');
  assert.equal(invoked, false);
});
test('rejects sparse arrays and custom prototypes', () => {
  const sparse = new Array(1);
  assert.throws(() => snapshotJson(sparse), /ARRAY_HOLE_OR_ACCESSOR/);
  assert.throws(() => snapshotJson(Object.assign(Object.create({ polluted: true }), { a: 1 })), /INVALID_PROTOTYPE/);
});
test('rejects cycles and non-finite numbers', () => {
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => snapshotJson(cyclic), /CIRCULAR_REFERENCE/);
  assert.throws(() => snapshotJson({ n: Infinity }), /NON_FINITE_NUMBER/);
});
test('rejects symbol keys and oversized structures', () => {
  assert.throws(() => snapshotJson({ [Symbol('x')]: 1 }), /SYMBOL_KEY/);
  assert.throws(() => snapshotJson({ a: { b: 1 } }, { maxDepth: 1 }), /LIMIT_EXCEEDED/);
});
