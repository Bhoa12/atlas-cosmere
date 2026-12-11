'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeCrossWorkEvidence } = require('./crossWorkAuthorization');

const receipt = (workId, evidenceIds = ['e1']) => ({
  status: 'authorized', workId, editionId: 'edition-1',
  manifestRevision: 'manifest-1', progressRevision: 3, evidenceIds
});

test('authorizes exactly the requested works independently', () => {
  const result = authorizeCrossWorkEvidence({
    requestedWorkIds: ['a', 'b'], receipts: [receipt('a'), receipt('b', ['e2'])]
  });
  assert.equal(result.status, 'authorized');
  assert.deepEqual(result.works.map((w) => w.workId), ['a', 'b']);
  assert.equal(Object.isFrozen(result.works[0].evidenceIds), true);
});

test('abstains when one work has no receipt', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a', 'b'], receipts: [receipt('a')]
  }).code, 'INVALID_SCOPE');
});

test('abstains on an unaccepted receipt', () => {
  const bad = { ...receipt('a'), status: 'rejected' };
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a'], receipts: [bad]
  }).code, 'INVALID_RECEIPT');
});

test('rejects duplicate requested works', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a', 'a'], receipts: [receipt('a'), receipt('a')]
  }).code, 'INVALID_WORK_SET');
});

test('rejects extra or substituted works', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a', 'b'], receipts: [receipt('a'), receipt('c')]
  }).code, 'WORK_SCOPE_MISMATCH');
});

test('rejects duplicate evidence within a work', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a'], receipts: [receipt('a', ['e1', 'e1'])]
  }).code, 'DUPLICATE_EVIDENCE');
});

test('rejects malformed progress revisions', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a'], receipts: [{ ...receipt('a'), progressRevision: -1 }]
  }).code, 'INVALID_RECEIPT');
});

test('rejects empty evidence sets', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: ['a'], receipts: [receipt('a', [])]
  }).code, 'INVALID_RECEIPT');
});

test('rejects blank work identifiers', () => {
  assert.equal(authorizeCrossWorkEvidence({
    requestedWorkIds: [' '], receipts: [receipt(' ')]
  }).code, 'INVALID_WORK_SET');
});
