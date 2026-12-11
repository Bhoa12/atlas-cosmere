'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateCrossWorkSpoilers } = require('./crossWorkSpoilerPolicy.cjs');

const scopes = [
  { workId: 'work-a', editionId: 'ed-a', manifestVersion: 'v1', completedChapter: 8 },
  { workId: 'work-b', editionId: 'ed-b', manifestVersion: 'v2', completedChapter: 3 }
];
const review = { status: 'approved', complete: true, relations: {
  c1: { status: 'approved', requiredWorkIds: ['work-a', 'work-b'] }
} };
const claim = requires => ({ id: 'c1', status: 'reviewed', requires });

test('permits a claim whose single-work dependency is within progress', () => {
  assert.equal(evaluateCrossWorkSpoilers({
    claims: [claim([{ workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:8 }])],
    readerScopes: scopes, relationReview: review
  }).allowed, true);
});

test('blocks a dependency beyond the completed chapter', () => {
  assert.equal(evaluateCrossWorkSpoilers({
    claims: [claim([{ workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:9 }])],
    readerScopes: scopes, relationReview: review
  }).reason, 'reading_scope_exceeded');
});

test('blocks a different edition or manifest', () => {
  const result = evaluateCrossWorkSpoilers({
    claims: [claim([{ workId:'work-a', editionId:'ed-x', manifestVersion:'v1', chapter:2 }])],
    readerScopes: scopes, relationReview: review
  });
  assert.equal(result.allowed, false);
});

test('blocks cross-work dependencies without explicit relation approval', () => {
  const result = evaluateCrossWorkSpoilers({
    claims: [claim([
      { workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:2 },
      { workId:'work-b', editionId:'ed-b', manifestVersion:'v2', chapter:2 }
    ])],
    readerScopes: scopes, relationReview: { status:'approved', complete:true, relations:{} }
  });
  assert.equal(result.reason, 'cross_work_relation_not_explicitly_approved');
});

test('permits explicitly reviewed cross-work dependencies within both scopes', () => {
  const result = evaluateCrossWorkSpoilers({
    claims: [claim([
      { workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:8 },
      { workId:'work-b', editionId:'ed-b', manifestVersion:'v2', chapter:3 }
    ])],
    readerScopes: scopes, relationReview: review
  });
  assert.equal(result.allowed, true);
});

test('blocks incomplete semantic review', () => {
  assert.equal(evaluateCrossWorkSpoilers({
    claims: [claim([{ workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:1 }])],
    readerScopes: scopes, relationReview: { status:'approved', complete:false }
  }).reason, 'incomplete_review');
});

test('blocks duplicate claim IDs and duplicate reader scopes', () => {
  const one = claim([{ workId:'work-a', editionId:'ed-a', manifestVersion:'v1', chapter:1 }]);
  assert.equal(evaluateCrossWorkSpoilers({
    claims:[one, one], readerScopes:scopes, relationReview:review
  }).allowed, false);
  assert.equal(evaluateCrossWorkSpoilers({
    claims:[one], readerScopes:[...scopes, scopes[0]], relationReview:review
  }).allowed, false);
});

test('blocks missing or malformed evidence requirements', () => {
  assert.equal(evaluateCrossWorkSpoilers({
    claims:[{ id:'c1', status:'reviewed', requires:[] }],
    readerScopes:scopes, relationReview:review
  }).allowed, false);
});
