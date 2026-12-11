'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReviewChallenge, verifyReviewReceipt } = require('./semanticReviewBinding.cjs');

const base = () => ({
  claims: [{ id: 'c1', text: 'A supported statement', evidenceIds: ['e1'] }],
  authorizedEvidenceIds: ['e1'],
  scope: {
    workId: 'work-a',
    editionId: 'edition-1',
    manifestRevision: 'manifest-2',
    progressRevision: 'progress-7',
    lastCompletedChapterId: 'chapter-8'
  }
});
const receiptFor = input => {
  const challenge = createReviewChallenge(input);
  return {
    status: 'pass',
    claimsDigest: challenge.claimsDigest,
    scopeDigest: challenge.scopeDigest,
    reviewedClaimIds: [...challenge.claimIds]
  };
};

test('accepts a complete review bound to exact claims and reading scope', () => {
  const input = base();
  assert.equal(verifyReviewReceipt({ ...input, receipt: receiptFor(input) }).allowed, true);
});

test('rejects a receipt after claim text changes', () => {
  const input = base();
  const receipt = receiptFor(input);
  input.claims[0].text = 'A different statement';
  assert.equal(verifyReviewReceipt({ ...input, receipt }).reason, 'review_binding_mismatch');
});

test('rejects a receipt after progress revision changes', () => {
  const input = base();
  const receipt = receiptFor(input);
  input.scope.progressRevision = 'progress-8';
  assert.equal(verifyReviewReceipt({ ...input, receipt }).reason, 'review_binding_mismatch');
});

test('rejects a receipt after authorized evidence changes', () => {
  const input = base();
  const receipt = receiptFor(input);
  input.authorizedEvidenceIds = ['e1', 'e2'];
  assert.equal(verifyReviewReceipt({ ...input, receipt }).reason, 'review_binding_mismatch');
});

test('rejects partial, duplicate, or negative review coverage', () => {
  const input = base();
  const receipt = receiptFor(input);
  assert.equal(verifyReviewReceipt({ ...input, receipt: { ...receipt, reviewedClaimIds: [] } }).allowed, false);
  assert.equal(verifyReviewReceipt({ ...input, receipt: { ...receipt, reviewedClaimIds: ['c1', 'c1'] } }).allowed, false);
  assert.equal(verifyReviewReceipt({ ...input, receipt: { ...receipt, status: 'unknown' } }).allowed, false);
});

test('rejects duplicate evidence ids and malformed scope', () => {
  const input = base();
  input.authorizedEvidenceIds = ['e1', 'e1'];
  assert.equal(verifyReviewReceipt({ ...input, receipt: {} }).reason, 'invalid_review_challenge');
  const malformed = base();
  malformed.scope.progressRevision = '';
  assert.throws(() => createReviewChallenge(malformed), /invalid_review_challenge/);
});

test('canonical hashing is independent of object key order', () => {
  const input = base();
  const challenge = createReviewChallenge(input);
  const reordered = {
    scope: {
      lastCompletedChapterId: 'chapter-8',
      progressRevision: 'progress-7',
      manifestRevision: 'manifest-2',
      editionId: 'edition-1',
      workId: 'work-a'
    },
    authorizedEvidenceIds: ['e1'],
    claims: [{ evidenceIds: ['e1'], text: 'A supported statement', id: 'c1' }]
  };
  assert.equal(createReviewChallenge(reordered).claimsDigest, challenge.claimsDigest);
  assert.equal(createReviewChallenge(reordered).scopeDigest, challenge.scopeDigest);
});
