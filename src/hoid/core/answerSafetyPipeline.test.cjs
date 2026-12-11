'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAnswerSafety } = require('./answerSafetyPipeline.cjs');
const { createReviewChallenge } = require('./semanticReviewBinding.cjs');

function fixture() {
  const progress = {
    workId: 'work-a', editionId: 'edition-1', manifestRevision: 'manifest-1',
    progressRevision: 4, completedOrdinal: 8
  };
  const evidence = [{
    evidenceId: 'ev-1', workId: 'work-a', editionId: 'edition-1',
    manifestRevision: 'manifest-1', chapterOrdinal: 8
  }];
  const claims = [{ id: 'claim-1', evidenceIds: ['ev-1'] }];
  const scope = {
    workId: progress.workId, editionId: progress.editionId,
    manifestRevision: progress.manifestRevision,
    progressRevision: String(progress.progressRevision),
    lastCompletedChapterId: String(progress.completedOrdinal)
  };
  const challenge = createReviewChallenge({
    claims, scope, authorizedEvidenceIds: ['ev-1']
  });
  const reviewReceipt = {
    status: 'pass', claimsDigest: challenge.claimsDigest,
    scopeDigest: challenge.scopeDigest, reviewedClaimIds: ['claim-1']
  };
  return { progress, evidence, claims, reviewReceipt, authorizedEvidenceIds: ['ev-1'] };
}

test('allows an answer only when evidence and review match the active scope', () => {
  const result = evaluateAnswerSafety(fixture());
  assert.equal(result.allowed, true);
  assert.equal(result.reason, 'answer_safety_checks_passed');
});

test('rejects a retrieved future chapter even if the reviewer says pass', () => {
  const input = fixture();
  input.evidence[0].chapterOrdinal = 9;
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects a stale receipt after progress changes', () => {
  const input = fixture();
  input.progress.progressRevision += 1;
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects claims changed after semantic review', () => {
  const input = fixture();
  input.claims[0].evidenceIds.push('ev-1');
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects an evidence-set substitution', () => {
  const input = fixture();
  input.authorizedEvidenceIds = ['ev-other'];
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects incomplete or negative semantic review', () => {
  const input = fixture();
  input.reviewReceipt.status = 'unknown';
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects cross-work evidence without an independent grant', () => {
  const input = fixture();
  input.evidence[0].workId = 'work-b';
  assert.equal(evaluateAnswerSafety(input).allowed, false);
});

test('rejects malformed inputs without throwing', () => {
  assert.equal(evaluateAnswerSafety(null).allowed, false);
  assert.equal(evaluateAnswerSafety({}).allowed, false);
});
