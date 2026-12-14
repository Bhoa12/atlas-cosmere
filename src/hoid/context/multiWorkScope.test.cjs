'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildScopeSet, authorizeWorkEvidence } = require('./multiWorkScope.cjs');

const a = { readerId:'reader-1', workId:'mistborn-1', editionId:'es-1', completedUnit:12, revision:4, manifestHash:'hash-a' };
const b = { readerId:'reader-1', workId:'stormlight-1', editionId:'es-1', completedUnit:3, revision:2, manifestHash:'hash-b' };
const ev = (overrides = {}) => ({ id:'ev-1', readerId:'reader-1', workId:'mistborn-1', editionId:'es-1', manifestHash:'hash-a', startUnit:8, endUnit:12, verified:true, ...overrides });

test('builds separate scopes for multiple works', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a,b] });
  assert.equal(set.status,'ready');
  assert.equal(set.get('mistborn-1','es-1').completedUnit,12);
  assert.equal(set.get('stormlight-1','es-1').completedUnit,3);
});
test('does not inherit a later work progress into another work', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a,b] });
  assert.equal(authorizeWorkEvidence(set, ev({ workId:'stormlight-1', manifestHash:'hash-b', endUnit:4 })), false);
});
test('rejects evidence beyond its own work boundary', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a,b] });
  assert.equal(authorizeWorkEvidence(set, ev({ endUnit:13 })), false);
});
test('rejects another reader and mismatched manifest', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a] });
  assert.equal(authorizeWorkEvidence(set, ev({ readerId:'reader-2' })), false);
  assert.equal(authorizeWorkEvidence(set, ev({ manifestHash:'stale' })), false);
});
test('rejects duplicate work-edition scopes as ambiguous', () => {
  assert.equal(buildScopeSet({ readerId:'reader-1', scopes:[a,a] }).status,'ambiguous');
});
test('rejects malformed or unsafe progress', () => {
  assert.equal(buildScopeSet({ readerId:'reader-1', scopes:[{...a, completedUnit:NaN}] }).status,'invalid');
  assert.equal(buildScopeSet({ readerId:'reader-1', scopes:[{...a, revision:Number.MAX_SAFE_INTEGER+1}] }).status,'invalid');
});
test('requires verified evidence with valid interval', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a] });
  assert.equal(authorizeWorkEvidence(set, ev({ verified:false })), false);
  assert.equal(authorizeWorkEvidence(set, ev({ startUnit:13, endUnit:12 })), false);
});
test('scope snapshots and returned scope list are immutable', () => {
  const set = buildScopeSet({ readerId:'reader-1', scopes:[a] });
  assert.equal(Object.isFrozen(set),true);
  assert.equal(Object.isFrozen(set.scopes),true);
  assert.equal(Object.isFrozen(set.scopes[0]),true);
});
