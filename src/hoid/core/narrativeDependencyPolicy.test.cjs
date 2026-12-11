'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateNarrativeDependencies } = require('./narrativeDependencyPolicy.cjs');

const scopeA = { workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-a1', completedChapter:8, progressRevision:4 };
const scopeB = { workId:'work-b', editionId:'edition-2', manifestRevision:'manifest-b1', completedChapter:3, progressRevision:9 };
const depA = { workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-a1', requiredThroughChapter:8, relationId:'relation-1', reviewStatus:'approved', reviewRevision:'review-2' };

test('allows reviewed dependencies within each explicit work scope', () => {
  const result = evaluateNarrativeDependencies({ claimId:'claim-1', dependencies:[depA], readerScopes:[scopeA,scopeB] });
  assert.equal(result.allowed, true);
  assert.equal(result.progressRevisions['work-a'], 4);
});

test('rejects a dependency requiring a future chapter', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[{...depA,requiredThroughChapter:9}],readerScopes:[scopeA]}).code,'FUTURE_CHAPTER_REQUIRED');
});

test('does not infer permission for another work', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[{...depA,workId:'work-c'}],readerScopes:[scopeA]}).code,'WORK_NOT_AUTHORIZED');
});

test('rejects unreviewed narrative relations', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[{...depA,reviewStatus:'pending'}],readerScopes:[scopeA]}).code,'UNREVIEWED_OR_INVALID_DEPENDENCY');
});

test('rejects edition and manifest drift', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[{...depA,editionId:'other'}],readerScopes:[scopeA]}).code,'SCOPE_VERSION_MISMATCH');
});

test('rejects empty dependency lists rather than treating them as safe', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[],readerScopes:[scopeA]}).code,'DEPENDENCIES_REQUIRED');
});

test('rejects duplicate work/relation pairs', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[depA,depA],readerScopes:[scopeA]}).code,'DUPLICATE_DEPENDENCY');
});

test('rejects duplicate or malformed reader scopes', () => {
  assert.equal(evaluateNarrativeDependencies({claimId:'c',dependencies:[depA],readerScopes:[scopeA,{...scopeA}]}).code,'INVALID_READER_SCOPE');
});
