'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createEvidenceGatedAnswer } = require('./evidenceGatedAnswer.cjs');

const dependency = { workId: 'synthetic-work', editionId: 'edition-1', manifestRevision: 'manifest-1', throughChapter: 3 };
const claim = { id: 'claim-1', dependencies: [dependency], evidence: [{ sourceId: 'synthetic-source-1' }] };
const candidate = { answer: 'Synthetic supported explanation.', claims: [claim] };
const context = { readerId: 'reader-1', progressRevision: 4 };

function gate(overrides = {}) {
  return createEvidenceGatedAnswer({
    authorizeDependency: async () => true,
    verifyClaimEvidence: async () => true,
    ...overrides
  });
}

test('publishes only when every dependency and evidence check passes', async () => {
  const result = await gate()(candidate, context);
  assert.deepEqual(result, { allowed: true, code: 'AUTHORIZED', answer: candidate.answer });
});
test('fails closed when claim dependencies are absent', async () => {
  const result = await gate()({ ...candidate, claims: [{ ...claim, dependencies: [] }] }, context);
  assert.equal(result.code, 'CLAIM_WITHOUT_DEPENDENCIES');
  assert.equal(result.answer, null);
});
test('fails closed when evidence is absent', async () => {
  const result = await gate()({ ...candidate, claims: [{ ...claim, evidence: [] }] }, context);
  assert.equal(result.code, 'CLAIM_WITHOUT_EVIDENCE');
});
test('fails closed when progress does not authorize a dependency', async () => {
  const result = await gate({ authorizeDependency: async () => false })(candidate, context);
  assert.equal(result.code, 'PROGRESS_NOT_AUTHORIZED');
});
test('fails closed when evidence cannot support a claim', async () => {
  const result = await gate({ verifyClaimEvidence: async () => false })(candidate, context);
  assert.equal(result.code, 'UNSUPPORTED_CLAIM');
});
test('rechecks progress freshness before publication', async () => {
  let checks = 0;
  const result = await gate()(candidate, { ...context, isCurrent: async () => ++checks === 1 });
  assert.equal(checks, 2);
  assert.equal(result.code, 'STALE_PROGRESS');
  assert.equal(result.answer, null);
});
test('does not trust provider output without an auditable claim list', async () => {
  const result = await gate()({ answer: 'Unsubstantiated provider prose.' }, context);
  assert.equal(result.code, 'NO_AUDITABLE_CLAIMS');
});
