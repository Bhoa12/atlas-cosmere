'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateClaims } = require('./claimSpoilerPolicy.cjs');

const grant = (workId, completedThroughChapter, readerId='reader-1') => ({
  readerId, workId, editionId:'edition-1', manifestRevision:'manifest-1',
  progressRevision:2, completedThroughChapter
});
const ev = (id, workId, start, end) => ({
  id, workId, editionId:'edition-1', manifestRevision:'manifest-1',
  chapterStart:start, chapterEnd:end, status:'verified'
});
const claim = (id, workId, start, end, evidenceIds) => ({
  id, workId, chapterStart:start, chapterEnd:end, evidenceIds
});
const run = (overrides={}) => evaluateClaims({
  authenticatedReaderId:'reader-1',
  grants:[grant('work-a',12),grant('work-b',5)],
  evidence:[ev('e-a','work-a',3,8),ev('e-b','work-b',2,5)],
  claims:[claim('c-a','work-a',4,8,['e-a']),claim('c-b','work-b',2,5,['e-b'])],
  ...overrides
});

test('allows claims backed by verified evidence within each work grant', () => {
  assert.equal(run().allowed, true);
});
test('fails closed when any claim exceeds its own work chapter', () => {
  const result=run({claims:[claim('c-a','work-a',4,8,['e-a']),claim('c-b','work-b',2,6,['e-b'])]});
  assert.equal(result.code,'FUTURE_CHAPTER');
});
test('does not borrow progress from another work', () => {
  const result=run({grants:[grant('work-a',12)],claims:[claim('c-b','work-b',2,5,['e-b'])]});
  assert.equal(result.code,'WORK_NOT_AUTHORIZED');
});
test('rejects evidence whose work differs from the claim', () => {
  assert.equal(run({claims:[claim('c','work-b',2,5,['e-a'])]}).code,'EVIDENCE_OUT_OF_SCOPE');
});
test('rejects evidence from another edition or manifest', () => {
  assert.equal(run({evidence:[{...ev('e-a','work-a',3,8),editionId:'edition-2'}]}).code,'EVIDENCE_OUT_OF_SCOPE');
  assert.equal(run({evidence:[{...ev('e-a','work-a',3,8),manifestRevision:'manifest-2'}]}).code,'EVIDENCE_OUT_OF_SCOPE');
});
test('rejects unverified evidence', () => {
  assert.equal(run({evidence:[{...ev('e-a','work-a',3,8),status:'pending'}]}).code,'INVALID_EVIDENCE_SET');
});
test('rejects claims without evidence', () => {
  assert.equal(run({claims:[claim('c','work-a',4,8,[])]}).code,'INVALID_CLAIM');
});
test('rejects evidence interval outside claim interval', () => {
  assert.equal(run({claims:[claim('c','work-a',4,6,['e-a'])]}).code,'EVIDENCE_OUT_OF_SCOPE');
});
test('rejects duplicate or foreign-reader grants', () => {
  assert.equal(run({grants:[grant('work-a',12),grant('work-a',20)]}).code,'INVALID_GRANT_SET');
  assert.equal(run({grants:[grant('work-a',12,'reader-2')]}).code,'INVALID_GRANT_SET');
});
test('returns no partial claims when a later claim fails', () => {
  const result=run({claims:[claim('ok','work-a',4,8,['e-a']),claim('bad','work-b',2,9,['e-b'])]});
  assert.equal(result.allowed,false);
  assert.deepEqual(result.claims,[]);
});
test('rejects malformed, oversized and empty requests', () => {
  assert.equal(run({claims:[]}).code,'INVALID_INPUT');
  assert.equal(run({claims:[claim('c','work-a',1,2,['e-a']),null]}).code,'INVALID_CLAIM');
  assert.equal(run({maxClaims:0}).code,'INVALID_INPUT');
});
