'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSemanticReview } = require('./semanticReviewContract.cjs');

const claims = [
  { id: 'claim-1', evidenceIds: ['ev-1', 'ev-2'] },
  { id: 'claim-2', evidenceIds: ['ev-3'] }
];
const review = {
  schemaVersion: 1, reviewerId: 'reviewer-independent', reviewerVersion: '1.2.0',
  decisionId: 'decision-42',
  claimReviews: [
    { claimId: 'claim-1', support: 'supported', spoilerRisk: 'none', evidenceIds: ['ev-1', 'ev-2'] },
    { claimId: 'claim-2', support: 'supported', spoilerRisk: 'none', evidenceIds: ['ev-3'] }
  ]
};

test('approves only a complete claim-by-claim review', () => {
  const result = validateSemanticReview({ claims, review });
  assert.equal(result.status, 'approved');
  assert.deepEqual(result.approvedClaimIds, ['claim-1', 'claim-2']);
  assert.ok(Object.isFrozen(result));
});
test('rejects a boolean or incomplete blanket approval', () => {
  assert.throws(() => validateSemanticReview({ claims, review: true }), /record/);
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, claimReviews: [review.claimReviews[0]] } }), /exactly one/);
});
test('rejects unsupported, uncertain and spoiler-risk findings', () => {
  for (const patch of [
    { support: 'unsupported' }, { support: 'uncertain' },
    { spoilerRisk: 'direct' }, { spoilerRisk: 'indirect' },
    { spoilerRisk: 'cross-work' }, { spoilerRisk: 'unknown' }
  ]) {
    const changed = { ...review, claimReviews: review.claimReviews.map((x, i) => i ? x : { ...x, ...patch }) };
    assert.throws(() => validateSemanticReview({ claims, review: changed }), /rejected claim/);
  }
});
test('rejects omitted, duplicated and unknown claim IDs', () => {
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, claimReviews: [review.claimReviews[0], review.claimReviews[0]] } }), /duplicate claim/);
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, claimReviews: [{ ...review.claimReviews[0], claimId: 'other' }, review.claimReviews[1]] } }), /unknown/);
});
test('requires the reviewer to account for every evidence item', () => {
  const changed = { ...review, claimReviews: [{ ...review.claimReviews[0], evidenceIds: ['ev-1'] }, review.claimReviews[1]] };
  assert.throws(() => validateSemanticReview({ claims, review: changed }), /complete claim evidence set/);
});
test('rejects evidence IDs not attached to the claim', () => {
  const changed = { ...review, claimReviews: [{ ...review.claimReviews[0], evidenceIds: ['ev-1', 'foreign'] }, review.claimReviews[1]] };
  assert.throws(() => validateSemanticReview({ claims, review: changed }), /not attached/);
});
test('rejects unknown fields, accessors and unsupported schema versions', () => {
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, approved: true } }), /unknown/);
  const hostile = { ...review };
  Object.defineProperty(hostile, 'reviewerId', { enumerable: true, get() { throw new Error('getter executed'); } });
  assert.throws(() => validateSemanticReview({ claims, review: hostile }), /accessor/);
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, schemaVersion: 2 } }), /schema/);
});

test('rejects sparse and accessor-bearing claim and review arrays without invoking getters', () => {
  const sparseClaims = new Array(2);
  assert.throws(() => validateSemanticReview({ claims: sparseClaims, review }), /dense/);
  const hostileClaims = [claims[0], claims[1]];
  Object.defineProperty(hostileClaims, '0', { enumerable: true, configurable: true, get() { throw new Error('claim getter executed'); } });
  assert.throws(() => validateSemanticReview({ claims: hostileClaims, review }), /data values only/);
  const hostileReviews = [review.claimReviews[0], review.claimReviews[1]];
  Object.defineProperty(hostileReviews, '1', { enumerable: true, configurable: true, get() { throw new Error('review getter executed'); } });
  assert.throws(() => validateSemanticReview({ claims, review: { ...review, claimReviews: hostileReviews } }), /data values only/);
});
