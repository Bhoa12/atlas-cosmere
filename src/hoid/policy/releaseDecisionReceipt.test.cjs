'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReleaseDecisionReceipt } = require('./releaseDecisionReceipt.cjs');

function validReceipt() {
  return {
    schemaVersion: 1, invocationId: 'inv-1', workId: 'mistborn-1', editionId: 'edition-a',
    manifestDigest: 'sha256:manifest', progressRevision: 4,
    evidence: [{ id: 'ev-1', workId: 'mistborn-1', editionId: 'edition-a', chapterOrdinal: 3,
      locatorVerified: true, authorized: true, sourceDigest: 'sha256:source' }],
    claims: [{ id: 'claim-1', evidenceIds: ['ev-1'] }],
    spoilerAssessment: { status: 'clear', policyVersion: 'spoiler-v1',
      checkedEvidenceIds: ['ev-1'], checkedClaimIds: ['claim-1'] },
    finalProgressRevision: 4, answerDigest: 'sha256:answer'
  };
}

test('accepts a complete release receipt without carrying answer text', () => {
  const result = validateReleaseDecisionReceipt(validReceipt());
  assert.equal(result.ok, true);
  assert.equal(result.receipt.evidenceCount, 1);
});

test('rejects a progress change after generation', () => {
  const receipt = validReceipt(); receipt.finalProgressRevision = 5;
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'progress_changed_or_invalid');
});

test('rejects evidence from another work or edition', () => {
  const receipt = validReceipt(); receipt.evidence[0].workId = 'another-work';
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'unauthorized_or_unverified_evidence');
});

test('rejects unverified or unauthorized locators', () => {
  const receipt = validReceipt(); receipt.evidence[0].locatorVerified = false;
  assert.equal(validateReleaseDecisionReceipt(receipt).ok, false);
});

test('rejects claims with unknown evidence', () => {
  const receipt = validReceipt(); receipt.claims[0].evidenceIds = ['missing'];
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'claim_references_unknown_evidence');
});

test('rejects evidence that supports no claim', () => {
  const receipt = validReceipt(); receipt.evidence.push({ ...receipt.evidence[0], id: 'ev-2' });
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'unbound_evidence');
});

test('requires every claim and evidence item to be spoiler-reviewed', () => {
  const receipt = validReceipt(); receipt.spoilerAssessment.checkedClaimIds = [];
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'incomplete_spoiler_review');
});

test('fails closed when the spoiler assessment is uncertain', () => {
  const receipt = validReceipt(); receipt.spoilerAssessment.status = 'unknown';
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'spoiler_review_not_clear');
});

test('rejects accessor properties without invoking them', () => {
  const receipt = validReceipt(); let invoked = false;
  Object.defineProperty(receipt, 'answerDigest', { enumerable: true, get() { invoked = true; return 'x'; } });
  assert.equal(validateReleaseDecisionReceipt(receipt).ok, false);
  assert.equal(invoked, false);
});

test('rejects sparse arrays in evidence and spoiler coverage', () => {
  const receipt = validReceipt();
  receipt.spoilerAssessment.checkedEvidenceIds = new Array(1);
  assert.equal(validateReleaseDecisionReceipt(receipt).ok, false);
  const second = validReceipt();
  second.evidence = new Array(1);
  assert.equal(validateReleaseDecisionReceipt(second).ok, false);
});

test('rejects stale schemas and malformed input', () => {
  const receipt = validReceipt(); receipt.schemaVersion = 2;
  assert.equal(validateReleaseDecisionReceipt(receipt).reason, 'unsupported_schema');
  assert.equal(validateReleaseDecisionReceipt(null).ok, false);
});
