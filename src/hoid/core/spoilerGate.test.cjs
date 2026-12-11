'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateSpoilerGate } = require('./spoilerGate.cjs');

const valid = () => ({
  claims: [{ id: 'claim-1', evidenceIds: ['evidence-1'] }],
  authorizedEvidenceIds: ['evidence-1'],
  semanticReview: { status: 'pass', reviewedClaimIds: ['claim-1'] }
});

test('allows fully grounded claims with complete semantic review', () => {
  assert.equal(evaluateSpoilerGate(valid()).allowed, true);
});

test('blocks evidence outside the authorized set', () => {
  const input = valid();
  input.claims[0].evidenceIds = ['future-evidence'];
  assert.equal(evaluateSpoilerGate(input).reason, 'unauthorized_claim_evidence');
});

test('blocks when semantic review fails or is unavailable', () => {
  const input = valid();
  input.semanticReview.status = 'unknown';
  assert.equal(evaluateSpoilerGate(input).allowed, false);
});

test('blocks partial semantic review coverage', () => {
  const input = valid();
  input.claims.push({ id: 'claim-2', evidenceIds: ['evidence-1'] });
  assert.equal(evaluateSpoilerGate(input).reason, 'incomplete_semantic_review_coverage');
});

test('blocks duplicate claim and evidence identifiers', () => {
  const input = valid();
  input.authorizedEvidenceIds.push('evidence-1');
  assert.equal(evaluateSpoilerGate(input).reason, 'invalid_authorized_evidence');
});

test('blocks claims without evidence', () => {
  const input = valid();
  input.claims[0].evidenceIds = [];
  assert.equal(evaluateSpoilerGate(input).reason, 'invalid_claim');
});

test('does not mutate caller-owned input', () => {
  const input = valid();
  const before = structuredClone(input);
  evaluateSpoilerGate(input);
  assert.deepEqual(input, before);
});
