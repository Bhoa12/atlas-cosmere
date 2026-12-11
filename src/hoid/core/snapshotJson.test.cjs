'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {snapshotJson}=require('./snapshotJson.cjs');
const {evaluateAnswerSafety}=require('./answerSafetyPipeline.cjs');
const {createReviewChallenge}=require('./semanticReviewBinding.cjs');

function validInput(){
 const progress={workId:'work-a',editionId:'edition-1',manifestRevision:'manifest-1',progressRevision:4,completedOrdinal:8};
 const evidence=[{evidenceId:'ev-1',workId:'work-a',editionId:'edition-1',manifestRevision:'manifest-1',chapterOrdinal:8}];
 const claims=[{id:'claim-1',evidenceIds:['ev-1']}];
 const scope={workId:progress.workId,editionId:progress.editionId,manifestRevision:progress.manifestRevision,progressRevision:'4',lastCompletedChapterId:'8'};
 const challenge=createReviewChallenge({claims,scope,authorizedEvidenceIds:['ev-1']});
 return {progress,evidence,claims,authorizedEvidenceIds:['ev-1'],reviewReceipt:{status:'pass',claimsDigest:challenge.claimsDigest,scopeDigest:challenge.scopeDigest,reviewedClaimIds:['claim-1']}};
}

test('snapshot rejects accessor properties without invoking them',()=>{
 let invoked=false;
 const value={safe:1};
 Object.defineProperty(value,'hostile',{enumerable:true,get(){invoked=true;throw Error('must not run');}});
 assert.throws(()=>snapshotJson(value),/snapshot_accessor_or_hidden_property/);
 assert.equal(invoked,false);
});

test('snapshot rejects every Proxy before invoking its traps',()=>{
 let invoked=false;
 const hostile=new Proxy({}, {ownKeys(){invoked=true;throw Error('must not run');}});
 assert.throws(()=>snapshotJson(hostile),/snapshot_non_json_value/);
 assert.equal(invoked,false);
 const revoked=Proxy.revocable({}, {});
 revoked.revoke();
 assert.throws(()=>snapshotJson(revoked.proxy),/snapshot_non_json_value/);
});

test('snapshot rejects hidden properties on records and arrays',()=>{
 const record={visible:1};
 Object.defineProperty(record,'hidden',{value:2,enumerable:false});
 assert.throws(()=>snapshotJson(record),/snapshot_accessor_or_hidden_property/);
 const array=['visible'];
 Object.defineProperty(array,'hidden',{value:2,enumerable:false});
 assert.throws(()=>snapshotJson(array),/snapshot_sparse_or_extended_array/);
});

test('snapshot rejects hostile limit objects without invoking accessors or proxy traps',()=>{
 let invoked=false;
 const limits={};
 Object.defineProperty(limits,'maxDepth',{enumerable:true,get(){invoked=true;return 3;}});
 assert.throws(()=>snapshotJson({ok:true},limits),/snapshot_invalid_limit_value/);
 assert.equal(invoked,false);
 const proxy=new Proxy({}, {ownKeys(){invoked=true;return [];}});
 assert.throws(()=>snapshotJson({ok:true},proxy),/snapshot_invalid_limits/);
 assert.equal(invoked,false);
});

test('snapshot rejects sparse arrays, symbols, cycles and non-finite numbers',()=>{
 const sparse=[]; sparse.length=2; sparse[1]='x';
 assert.throws(()=>snapshotJson(sparse));
 assert.throws(()=>snapshotJson({[Symbol('x')]:1}));
 const cycle={}; cycle.self=cycle;
 assert.throws(()=>snapshotJson(cycle));
 assert.throws(()=>snapshotJson({n:NaN}));
});

test('snapshot returns recursively frozen detached data',()=>{
 const source={nested:{value:1},items:[{id:'a'}]};
 const copy=snapshotJson(source);
 source.nested.value=2;
 assert.equal(copy.nested.value,1);
 assert.equal(Object.isFrozen(copy.nested),true);
 assert.equal(Object.isFrozen(copy.items[0]),true);
});

test('pipeline still permits a valid synthetic answer',()=>{
 assert.equal(evaluateAnswerSafety(validInput()).allowed,true);
});

test('pipeline fails closed on getter-backed progress without invoking it',()=>{
 const input=validInput(); let invoked=false;
 Object.defineProperty(input.progress,'workId',{enumerable:true,get(){invoked=true;return 'work-a';}});
 const result=evaluateAnswerSafety(input);
 assert.equal(result.allowed,false);
 assert.equal(invoked,false);
});

test('pipeline fails closed on hostile proxy and sparse evidence array',()=>{
 const hostile=new Proxy({}, {ownKeys(){throw Error('hostile');}});
 assert.equal(evaluateAnswerSafety(hostile).allowed,false);
 const input=validInput(); input.evidence.length=2;
 assert.equal(evaluateAnswerSafety(input).allowed,false);
});

test('pipeline rejects mutated or stale payloads after receipt creation',()=>{
 const changed=validInput(); changed.claims[0].id='changed';
 assert.equal(evaluateAnswerSafety(changed).allowed,false);
 const stale=validInput(); stale.progress.progressRevision=5;
 assert.equal(evaluateAnswerSafety(stale).allowed,false);
});
