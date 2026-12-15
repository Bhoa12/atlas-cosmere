'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {createHoidRuntime,snapshotJson}=require('./createHoidRuntime.cjs');
const command={userId:'u1',workId:'mistborn-era1',editionId:'ed1',question:'Explain the scene so far'};
const progress={userId:'u1',workId:'mistborn-era1',editionId:'ed1',manifestRevision:'m1',chapterOrdinal:12,revision:7};
const evidence=[{evidenceId:'ev1',workId:'mistborn-era1',editionId:'ed1',manifestRevision:'m1',chapterOrdinal:8}];
function ports(o={}){let reads=0;return {readProgress:async()=>{reads++;return o.changed&&reads>1?{...progress,revision:8}:progress;},retrieveEvidence:async()=>o.future?[{...evidence[0],chapterOrdinal:13}]:evidence,generateDraft:async()=>({response:'A supported explanation.',claims:[{id:'c1',text:'Claim grounded in evidence'}]}),reviewClaims:async({payloadDigest})=>o.badReview?{approved:true,payloadDigest:'wrong',reviewerId:'r1',decisions:[{support:'supported',spoiler:'none'}]}:{approved:true,payloadDigest,reviewerId:'r1',decisions:[{support:'supported',spoiler:'none'}]},publishAtomically:async()=>({committed:true}),...o.ports};}
test('publishes only after review and unchanged progress',async()=>assert.equal((await createHoidRuntime(ports()).answer(command)).status,'published'));
test('rejects future chapter evidence',async()=>assert.equal((await createHoidRuntime(ports({future:true})).answer(command)).reason,'evidence-out-of-scope'));
test('rejects stale semantic receipt',async()=>assert.equal((await createHoidRuntime(ports({badReview:true})).answer(command)).reason,'semantic-review-rejected'));
test('rejects progress changed during review',async()=>assert.equal((await createHoidRuntime(ports({changed:true})).answer(command)).reason,'progress-changed'));
test('requires atomic publication acknowledgement',async()=>assert.equal((await createHoidRuntime(ports({ports:{publishAtomically:async()=>({committed:false})}})).answer(command)).reason,'atomic-publication-rejected'));
test('provider gets detached frozen data and cannot mutate trusted evidence',async()=>{const r=await createHoidRuntime(ports({ports:{generateDraft:async input=>{assert(Object.isFrozen(input.evidence[0]));assert.throws(()=>{input.evidence[0].chapterOrdinal=999},TypeError);return {response:'safe',claims:[{id:'c1',text:'grounded'}]};}}})).answer(command);assert.equal(r.status,'published');assert.equal(evidence[0].chapterOrdinal,8);});
test('rejects duplicate evidence IDs',async()=>assert.equal((await createHoidRuntime(ports({ports:{retrieveEvidence:async()=>[evidence[0],evidence[0]]}})).answer(command)).reason,'duplicate-evidence'));
test('snapshot rejects getters without invoking them',()=>{let invoked=false;const v={};Object.defineProperty(v,'x',{enumerable:true,get(){invoked=true;return 1;}});assert.throws(()=>snapshotJson(v),/accessor/);assert.equal(invoked,false);});
