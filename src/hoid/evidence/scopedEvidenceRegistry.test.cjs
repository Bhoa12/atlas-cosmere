'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createScopedEvidenceRegistry, validateReceipt } = require('./scopedEvidenceRegistry.cjs');

const principal = 'reader-1';
const query = { workId:'work-a', editionId:'edition-a', manifestRevision:'manifest-4' };
const receipt = (overrides={}) => ({ readerId:principal, ...query, revision:8, completedThroughChapter:12, issuedAt:1797120000, signature:'sig:test', ...overrides });
const record = (overrides={}) => ({ id:'ev-1', ...query, chapterStart:3, chapterEnd:10, sourceId:'private-source', sourceRevision:'r2', checksum:'sha256:abc', status:'verified', locator:{spineIndex:3}, ...overrides });
const make = (overrides={}) => {
  const calls = { list:0, progress:0 };
  const registry = createScopedEvidenceRegistry({
    listRecords: async () => { calls.list++; return [record()]; },
    verifyProgressReceipt: async () => { calls.progress++; return true; },
    verifyProvenance: async () => true,
    ...overrides
  });
  return { registry, calls };
};

test('accepts a matching receipt bound to the authenticated principal', async () => {
  const {registry}=make();
  const result=await registry.findAuthorized(query,receipt(),principal);
  assert.equal(result.records.length,1);
  assert.equal(result.readerId,principal);
  assert.equal(result.progressRevision,8);
});
test('rejects a receipt belonging to another authenticated reader before verification or listing', async () => {
  const {registry,calls}=make();
  const result=await registry.findAuthorized(query,receipt({readerId:'reader-2'}),principal);
  assert.equal(result.code,'READER_IDENTITY_MISMATCH');
  assert.equal(calls.progress,0);
  assert.equal(calls.list,0);
});
test('requires an authenticated principal; receipt readerId is not accepted as identity', async () => {
  const {registry,calls}=make();
  assert.equal((await registry.findAuthorized(query,receipt())).code,'MISSING_AUTHENTICATED_READER');
  assert.equal(calls.list,0);
});
test('rejects cross-work progress before listing evidence', async () => {
  const {registry,calls}=make();
  const result=await registry.findAuthorized(query,receipt({workId:'work-b'}),principal);
  assert.equal(result.code,'PROGRESS_SCOPE_MISMATCH');
  assert.equal(calls.list,0);
});
test('rejects edition and manifest mismatches', () => {
  assert.equal(validateReceipt(receipt({editionId:'edition-b'}),query,principal),'PROGRESS_SCOPE_MISMATCH');
  assert.equal(validateReceipt(receipt({manifestRevision:'manifest-3'}),query,principal),'PROGRESS_SCOPE_MISMATCH');
});
test('rejects missing signature or invalid revision', async () => {
  const {registry,calls}=make();
  assert.equal((await registry.findAuthorized(query,receipt({signature:''}),principal)).allowed,false);
  assert.equal((await registry.findAuthorized(query,receipt({revision:0}),principal)).allowed,false);
  assert.equal(calls.list,0);
});
test('rejects a fabricated but structurally valid receipt when verifier denies it', async () => {
  const {registry,calls}=make({verifyProgressReceipt:async()=>false});
  assert.equal((await registry.findAuthorized(query,receipt(),principal)).code,'UNTRUSTED_PROGRESS');
  assert.equal(calls.list,0);
});
test('fails closed when progress verification throws', async () => {
  const {registry,calls}=make({verifyProgressReceipt:async()=>{throw Error('offline');}});
  assert.equal((await registry.findAuthorized(query,receipt(),principal)).code,'PROGRESS_VERIFICATION_FAILED');
  assert.equal(calls.list,0);
});
test('blocks evidence beyond the scoped chapter boundary', async () => {
  const {registry}=make({listRecords:async()=>[record({chapterEnd:13})]});
  assert.equal((await registry.findAuthorized(query,receipt(),principal)).records.length,0);
});
test('rejects unverified and text-bearing evidence', async () => {
  const {registry}=make({listRecords:async()=>[record({status:'quarantined'}),record({id:'ev-2',text:'forbidden'})]});
  assert.equal((await registry.findAuthorized(query,receipt(),principal)).records.length,0);
});
test('fails closed on registry and provenance errors', async () => {
  const down=make({listRecords:async()=>{throw Error('offline');}});
  assert.equal((await down.registry.findAuthorized(query,receipt(),principal)).code,'REGISTRY_UNAVAILABLE');
  const bad=make({verifyProvenance:async()=>{throw Error('offline');}});
  assert.equal((await bad.registry.findAuthorized(query,receipt(),principal)).records.length,0);
});
test('rejects malformed queries before calling adapters', async () => {
  const {registry,calls}=make();
  assert.equal((await registry.findAuthorized({},receipt(),principal)).code,'INVALID_QUERY');
  assert.equal(calls.list,0);
});
test('snapshots query and receipt before awaiting trust adapters', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  let verifiedReceipt;
  const {registry} = make({
    verifyProgressReceipt: async value => { verifiedReceipt=value; await wait; return true; },
    listRecords: async scope => [record({workId:scope.workId, editionId:scope.editionId, manifestRevision:scope.manifestRevision})]
  });
  const mutableQuery = {...query};
  const mutableReceipt = receipt();
  const pending = registry.findAuthorized(mutableQuery, mutableReceipt, principal);
  mutableQuery.workId = 'work-b';
  mutableReceipt.completedThroughChapter = 0;
  release();
  const result = await pending;
  assert.equal(verifiedReceipt.workId, 'work-a');
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].workId, 'work-a');
});
