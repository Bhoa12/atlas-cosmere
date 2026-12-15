'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { prepareAnswerRelease } = require('./answerReleaseGate.cjs');
const progress = Object.freeze({ workId:'mistborn-era1-book1', editionId:'edition-a', manifestRevision:'sha256:manifest-a',
  completedChapterOrdinal:12, progressRevision:7, readerSessionId:'reader-session-a' });
const evidence = [{ id:'ev-1', workId:progress.workId, editionId:progress.editionId,
  manifestRevision:progress.manifestRevision, chapterOrdinal:10, locatorDigest:'sha256:loc-1' }];
const claims = [{ text:'A supported, spoiler-safe statement.', evidenceIds:['ev-1'] }];
const approve = async () => true;
const readCurrent = async () => progress;
const run = (overrides = {}) => prepareAnswerRelease({ progressSnapshot:progress, readCurrentProgress:readCurrent,
  evidence, claims, semanticReview:approve, ...overrides });
test('allows structurally scoped claims after asynchronous independent review', async () => assert.equal((await run()).status, 'authorized-draft'));
test('rejects evidence from a future chapter', async () => await assert.rejects(run({ evidence:[{...evidence[0], chapterOrdinal:13}] }), /outside the authorized/));
test('rejects cross-work evidence', async () => await assert.rejects(run({ evidence:[{...evidence[0], workId:'stormlight-book1'}] }), /outside the authorized/));
test('rejects unknown claim evidence IDs', async () => await assert.rejects(run({ claims:[{text:'claim', evidenceIds:['future-evidence']}] }), /unknown/));
test('abstains when semantic review is absent, false, or throws', async () => {
  await assert.rejects(run({ semanticReview:undefined }), /semantic reviewer is required/);
  await assert.rejects(run({ semanticReview:async () => false }), /did not approve/);
  await assert.rejects(run({ semanticReview:async () => { throw new Error('review outage'); } }), /semantic review failed/);
});
test('re-reads authoritative progress after the asynchronous review completes', async () => {
  const events=[];
  const result=await run({semanticReview:async()=>{events.push('review');return true;},readCurrentProgress:async()=>{events.push('read');return progress;}});
  assert.equal(result.status,'authorized-draft');assert.deepEqual(events,['review','read']);
});
test('discards a draft when progress changes during semantic review', async () => await assert.rejects(run({
  semanticReview:async()=>true,readCurrentProgress:async()=>({...progress,progressRevision:8}) }), /progress changed/));
test('abstains when authoritative progress cannot be re-read', async () => await assert.rejects(run({
  readCurrentProgress:async()=>{throw new Error('database unavailable');} }), /re-read failed/));
test('rejects unknown or accessor properties', async () => {
  await assert.rejects(run({progressSnapshot:{...progress, admin:true}}), /unknown/);
  const accessor={...progress}; Object.defineProperty(accessor,'workId',{enumerable:true,get(){return 'other';}});
  await assert.rejects(run({progressSnapshot:accessor}), /accessor/);
});
test('rejects sparse and accessor-bearing evidence arrays without reading getters', async () => {
  const sparse = new Array(1);
  await assert.rejects(run({ evidence:sparse }), /dense array/);
  const hostile = [evidence[0]];
  Object.defineProperty(hostile, '0', { enumerable:true, configurable:true, get(){ throw new Error('getter executed'); } });
  await assert.rejects(run({ evidence:hostile }), /dense array/);
});
