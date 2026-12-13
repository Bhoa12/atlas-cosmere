'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSemanticSpoilerGate } = require('./semanticSpoilerGate.cjs');

const progress = () => ({ readerId:'reader-1', revision:7,
  byWork:{ workA:{completedThroughChapter:12}, workB:{completedThroughChapter:4} } });
const claim = (overrides={}) => ({ id:'c1', workId:'workA', chapterStart:3,
  chapterEnd:8, evidenceIds:['ev1'], ...overrides });
function gate(options={}) {
  let reads=0;
  return createSemanticSpoilerGate({
    readProgress: async () => { reads++; return options.changed && reads>1
      ? {...progress(),revision:8} : progress(); },
    assessClaim: async c => options.assessment || ({status:'supported',
      semanticRisk:'none',workId:c.workId,chapterStart:c.chapterStart,chapterEnd:c.chapterEnd}),
    verifyEvidence: async () => options.evidence !== false
  });
}
test('allows fully scoped supported claim', async()=>{
  const r=await gate().evaluate({readerId:'reader-1',claims:[claim()],progressRevision:7});
  assert.equal(r.allowed,true);
});
test('blocks a future chapter', async()=>{
  const r=await gate().evaluate({readerId:'reader-1',claims:[claim({chapterEnd:13})],progressRevision:7});
  assert.equal(r.code,'UNAUTHORIZED_SCOPE');
});
test('blocks missing evidence', async()=>{
  const r=await gate().evaluate({readerId:'reader-1',claims:[claim({evidenceIds:[]})],progressRevision:7});
  assert.equal(r.code,'INVALID_CLAIM');
});
test('blocks evidence rejected by trusted verifier', async()=>{
  const r=await gate({evidence:false}).evaluate({readerId:'reader-1',claims:[claim()],progressRevision:7});
  assert.equal(r.code,'EVIDENCE_REJECTED');
});
test('blocks semantic risk', async()=>{
  const r=await gate({assessment:{status:'supported',semanticRisk:'indirect-spoiler',workId:'workA',chapterStart:3,chapterEnd:8}})
    .evaluate({readerId:'reader-1',claims:[claim()],progressRevision:7});
  assert.equal(r.code,'SEMANTIC_RISK_OR_UNVERIFIED');
});
test('blocks unsupported claims', async()=>{
  const r=await gate({assessment:{status:'unknown',semanticRisk:'none',workId:'workA',chapterStart:3,chapterEnd:8}})
    .evaluate({readerId:'reader-1',claims:[claim()],progressRevision:7});
  assert.equal(r.allowed,false);
});
test('does not borrow progress from another work', async()=>{
  const r=await gate().evaluate({readerId:'reader-1',claims:[claim({workId:'workC'})],progressRevision:7});
  assert.equal(r.code,'UNAUTHORIZED_SCOPE');
});
test('blocks reader mismatch', async()=>{
  const r=await gate().evaluate({readerId:'reader-2',claims:[claim()],progressRevision:7});
  assert.equal(r.code,'PROGRESS_MISMATCH');
});
test('blocks progress changing during evaluation', async()=>{
  const r=await gate({changed:true}).evaluate({readerId:'reader-1',claims:[claim()],progressRevision:7});
  assert.equal(r.code,'PROGRESS_CHANGED');
});
test('blocks mutation/accessor-shaped input', async()=>{
  const c=claim(); Object.defineProperty(c,'chapterEnd',{get(){return 8;}});
  const r=await gate().evaluate({readerId:'reader-1',claims:[c],progressRevision:7});
  assert.equal(r.code,'INVALID_CLAIMS');
});
test('blocks empty and oversized requests', async()=>{
  const r=await gate().evaluate({readerId:'reader-1',claims:[],progressRevision:7});
  assert.equal(r.code,'INVALID_REQUEST');
});
