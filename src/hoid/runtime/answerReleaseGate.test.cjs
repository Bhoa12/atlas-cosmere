'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { prepareAnswerRelease } = require('./answerReleaseGate.cjs');
const progress = Object.freeze({ workId:'mistborn-era1-book1', editionId:'edition-a', manifestRevision:'sha256:manifest-a',
  completedChapterOrdinal:12, progressRevision:7, readerSessionId:'reader-session-a' });
const evidence = [{ id:'ev-1', workId:progress.workId, editionId:progress.editionId,
  manifestRevision:progress.manifestRevision, chapterOrdinal:10, locatorDigest:'sha256:loc-1' }];
const claims = [{ text:'A supported, spoiler-safe statement.', evidenceIds:['ev-1'] }];
const approve = () => true;
const run = (overrides = {}) => prepareAnswerRelease({ progressSnapshot:progress, currentProgressSnapshot:progress,
  evidence, claims, semanticReview:approve, ...overrides });
test('allows structurally scoped claims after independent review', () => assert.equal(run().status, 'authorized-draft'));
test('rejects evidence from a future chapter', () => assert.throws(() => run({ evidence:[{...evidence[0], chapterOrdinal:13}] }), /outside the authorized/));
test('rejects cross-work evidence', () => assert.throws(() => run({ evidence:[{...evidence[0], workId:'stormlight-book1'}] }), /outside the authorized/));
test('rejects unknown claim evidence IDs', () => assert.throws(() => run({ claims:[{text:'claim', evidenceIds:['future-evidence']}] }), /unknown/));
test('abstains when semantic review is absent or inconclusive', () => {
  assert.throws(() => run({ semanticReview:undefined }), /semantic reviewer is required/);
  assert.throws(() => run({ semanticReview:() => false }), /did not approve/);
});
test('discards a draft when progress changes during generation', () => assert.throws(() => run({
  currentProgressSnapshot:{...progress, progressRevision:8} }), /progress changed/));
test('rejects unknown or accessor properties', () => {
  assert.throws(() => run({progressSnapshot:{...progress, admin:true}}), /unknown/);
  const accessor={...progress}; Object.defineProperty(accessor,'workId',{enumerable:true,get(){return 'other';}});
  assert.throws(() => run({progressSnapshot:accessor}), /accessor/);
});

test('rejects sparse and accessor-bearing evidence arrays without reading getters', () => {
  const sparse = new Array(1);
  assert.throws(() => run({ evidence:sparse }), /dense array/);
  const hostile = [evidence[0]];
  Object.defineProperty(hostile, '0', { enumerable:true, configurable:true, get(){ throw new Error('getter executed'); } });
  assert.throws(() => run({ evidence:hostile }), /dense array/);
});
