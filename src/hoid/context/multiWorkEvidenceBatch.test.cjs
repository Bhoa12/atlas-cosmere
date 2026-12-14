'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildScopeSet } = require('./multiWorkScope.cjs');
const { authorizeEvidenceBatch } = require('./multiWorkEvidenceBatch.cjs');

const scopes = [
  { readerId:'r1', workId:'work-a', editionId:'ed-a', completedUnit:8, revision:2, manifestHash:'ma' },
  { readerId:'r1', workId:'work-b', editionId:'ed-b', completedUnit:4, revision:5, manifestHash:'mb' }
];
const scopeSet = () => buildScopeSet({ readerId:'r1', scopes });
const evidence = () => [
  { id:'a1', readerId:'r1', workId:'work-a', editionId:'ed-a', manifestHash:'ma', startUnit:2, endUnit:8, verified:true },
  { id:'b1', readerId:'r1', workId:'work-b', editionId:'ed-b', manifestHash:'mb', startUnit:1, endUnit:4, verified:true }
];
const required = () => [{ workId:'work-a', editionId:'ed-a' }, { workId:'work-b', editionId:'ed-b' }];

test('authorizes a complete batch spanning two independent works', () => {
  const result = authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:evidence() });
  assert.equal(result.status, 'authorized');
  assert.equal(result.scopes.length, 2);
  assert.deepEqual(result.evidenceIds, ['a1','b1']);
});
test('denies a batch when one requested work has no evidence', () => {
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:evidence().slice(0,1) }).status, 'denied');
});
test('denies evidence from a work not explicitly requested', () => {
  const extra = { ...evidence()[0], id:'x', workId:'work-c', editionId:'ed-c' };
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:[evidence()[0], extra] }).status, 'denied');
});
test('denies future evidence against that work own frontier', () => {
  const items = evidence(); items[1].endUnit = 5;
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:items }).status, 'denied');
});
test('denies duplicate evidence identifiers', () => {
  const items = evidence(); items[1].id = items[0].id;
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:items }).status, 'denied');
});
test('denies duplicate or unknown requested scopes', () => {
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:[...required(), required()[0]], evidence:evidence() }).status, 'denied');
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:[...required().slice(0,1), {workId:'unknown',editionId:'x'}], evidence:evidence() }).status, 'denied');
});
test('denies cross-reader and stale-manifest evidence', () => {
  const items = evidence(); items[0].readerId = 'r2';
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:items }).status, 'denied');
  const stale = evidence(); stale[1].manifestHash = 'old';
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:stale }).status, 'denied');
});
test('denies empty and malformed inputs', () => {
  assert.equal(authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:[] }).status, 'denied');
  assert.equal(authorizeEvidenceBatch({ scopeSet:null, requiredScopes:required(), evidence:evidence() }).status, 'denied');
});
test('returns immutable receipt snapshots', () => {
  const result = authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:evidence() });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.evidence), true);
  assert.equal(Object.isFrozen(result.scopes[0]), true);
});
test('does not mutate source scope or evidence objects', () => {
  const input = evidence(); const before = JSON.stringify(input);
  authorizeEvidenceBatch({ scopeSet:scopeSet(), requiredScopes:required(), evidence:input });
  assert.equal(JSON.stringify(input), before);
});
