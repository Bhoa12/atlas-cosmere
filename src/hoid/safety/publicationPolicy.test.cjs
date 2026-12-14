'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluatePublication } = require('./publicationPolicy.cjs');
const valid = () => ({
 expectedRevision:7,currentRevision:7,
 authorizedEvidenceIds:['work:edition:unit:ev1','work:edition:unit:ev2'],
 retrievedEvidenceIds:['work:edition:unit:ev2','work:edition:unit:ev1'],
 claims:[{id:'claim-1',evidenceIds:['work:edition:unit:ev1']}],
 spoilerAssessment:{status:'safe',progressRevision:7}
});
test('allows fully current scoped response',()=>{const r=evaluatePublication(valid());assert.equal(r.allowed,true);assert.equal(Object.isFrozen(r),true);});
test('rejects stale progress',()=>{const x=valid();x.currentRevision=8;assert.equal(evaluatePublication(x).reason,'stale_progress');});
test('rejects evidence outside authorized set',()=>{const x=valid();x.retrievedEvidenceIds.push('future:ev9');assert.equal(evaluatePublication(x).reason,'evidence_scope_mismatch');});
test('rejects duplicate evidence IDs',()=>{const x=valid();x.authorizedEvidenceIds.push(x.authorizedEvidenceIds[0]);assert.equal(evaluatePublication(x).reason,'invalid_evidence_set');});
test('rejects claims without evidence',()=>{const x=valid();x.claims[0].evidenceIds=[];assert.equal(evaluatePublication(x).reason,'unsubstantiated_claim');});
test('rejects claims citing unauthorized evidence',()=>{const x=valid();x.claims[0].evidenceIds=['unknown'];assert.equal(evaluatePublication(x).reason,'unsubstantiated_claim');});
test('rejects missing claims',()=>{const x=valid();x.claims=[];assert.equal(evaluatePublication(x).reason,'missing_claims');});
test('rejects unsafe or stale spoiler assessment',()=>{for(const s of [null,{status:'unsafe',progressRevision:7},{status:'safe',progressRevision:6}]){const x=valid();x.spoilerAssessment=s;assert.equal(evaluatePublication(x).allowed,false);}});
test('rejects malformed revisions',()=>{const x=valid();x.expectedRevision=Number.MAX_SAFE_INTEGER+1;assert.equal(evaluatePublication(x).reason,'invalid_revision');});
test('does not mutate caller input',()=>{const x=valid(),before=structuredClone(x);evaluatePublication(x);assert.deepEqual(x,before);});
