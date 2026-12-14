'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { guardSemanticPorts } = require('./guardSemanticPorts.cjs');

const validProgress = { readerId: 'reader-1', revision: 3, byWork: {} };
const validAssessment = { status: 'supported', semanticRisk: 'none',
  workId: 'work-1', chapterStart: 1, chapterEnd: 2 };

function ports(overrides = {}) {
  return guardSemanticPorts({
    readProgress: async () => validProgress,
    assessClaim: async () => validAssessment,
    verifyEvidence: async () => true,
    ...overrides
  });
}

test('requires all three trusted ports', () => {
  assert.throws(() => guardSemanticPorts({}), /MISSING_TRUST_PORT/);
});

test('maps rejected progress reads to null', async () => {
  assert.equal(await ports({ readProgress: async () => { throw Error('secret'); } }).readProgress('r'), null);
});

test('maps rejected semantic assessment to null', async () => {
  assert.equal(await ports({ assessClaim: async () => Promise.reject(Error('secret')) }).assessClaim({}), null);
});

test('maps evidence exceptions and truthy non-booleans to false', async () => {
  assert.equal(await ports({ verifyEvidence: async () => { throw Error('secret'); } }).verifyEvidence({}), false);
  assert.equal(await ports({ verifyEvidence: async () => 'yes' }).verifyEvidence({}), false);
});

test('rejects malformed port result shapes', async () => {
  assert.equal(await ports({ readProgress: async () => [] }).readProgress('r'), null);
  assert.equal(await ports({ assessClaim: async () => null }).assessClaim({}), null);
});

test('preserves valid results and literal true evidence verification', async () => {
  const p = ports();
  assert.equal(await p.readProgress('reader-1'), validProgress);
  assert.equal(await p.assessClaim({}), validAssessment);
  assert.equal(await p.verifyEvidence({}), true);
});

test('does not expose adapter exception messages', async () => {
  const p = ports({ verifyEvidence: async () => { throw Error('provider credential leaked'); } });
  assert.equal(await p.verifyEvidence({}), false);
});
