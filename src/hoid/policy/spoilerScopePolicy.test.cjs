'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DENIAL, authorizeEvidence } = require('./spoilerScopePolicy.cjs');

const progress = {
  workId: 'final-empire', editionId: 'edition-a', outlineVersion: 'outline-1',
  revision: 4, completedOrdinal: 8
};
const evidence = (overrides = {}) => ({
  evidenceId: 'ev-7', workId: 'final-empire', editionId: 'edition-a',
  outlineVersion: 'outline-1', ordinal: 7, verified: true, ...overrides
});

test('allows verified evidence at or before completed ordinal', () => {
  assert.equal(authorizeEvidence(progress, evidence()).allowed, true);
});
test('blocks evidence beyond current progress', () => {
  assert.equal(authorizeEvidence(progress, evidence({ ordinal: 9 })).reason, DENIAL.BEYOND_PROGRESS);
});
test('blocks a different edition', () => {
  assert.equal(authorizeEvidence(progress, evidence({ editionId: 'edition-b' })).reason, DENIAL.EDITION_MISMATCH);
});
test('blocks stale outline locators', () => {
  assert.equal(authorizeEvidence(progress, evidence({ outlineVersion: 'outline-2' })).reason, DENIAL.OUTLINE_MISMATCH);
});
test('blocks unverified evidence', () => {
  assert.equal(authorizeEvidence(progress, evidence({ verified: false })).reason, DENIAL.UNVERIFIED_EVIDENCE);
});
test('denies cross-work evidence unless explicitly granted', () => {
  const other = evidence({ workId: 'well-of-ascension', editionId: 'edition-w', outlineVersion: 'outline-w', ordinal: 2 });
  assert.equal(authorizeEvidence(progress, other).reason, DENIAL.CROSS_WORK_NOT_GRANTED);
  const granted = { ...progress, grants: [{ workId: other.workId, editionId: other.editionId, outlineVersion: other.outlineVersion, maxOrdinal: 2 }] };
  assert.equal(authorizeEvidence(granted, other).allowed, true);
});
test('rejects stale progress revision', () => {
  assert.equal(authorizeEvidence(progress, evidence(), 3).reason, DENIAL.STALE_PROGRESS);
});
test('rejects accessor properties without invoking them', () => {
  let invoked = false;
  const hostile = { ...evidence() };
  Object.defineProperty(hostile, 'ordinal', { enumerable: true, get() { invoked = true; return 1; } });
  assert.equal(authorizeEvidence(progress, hostile).reason, DENIAL.INVALID_INPUT);
  assert.equal(invoked, false);
});
test('fails closed for malformed records', () => {
  assert.equal(authorizeEvidence(null, evidence()).reason, DENIAL.INVALID_INPUT);
});
