'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeVersionedDisclosure } = require('./versionedDisclosureFrontier.cjs');

const progress = [
  { workId: 'work-a', editionId: 'ed-a', manifestRevision: 'm1', completedThroughChapter: 20 },
  { workId: 'work-b', editionId: 'ed-b', manifestRevision: 'm3', completedThroughChapter: 7 }
];
const frontier = [
  { workId: 'work-a', editionId: 'ed-a', manifestRevision: 'm1', throughChapter: 18 },
  { workId: 'work-b', editionId: 'ed-b', manifestRevision: 'm3', throughChapter: 7 }
];
const request = (overrides = {}) => ({
  claimId: 'claim-1', catalogRevision: 'catalog-2026-12-12',
  frontier, readerProgress: progress, ...overrides
});

test('authorizes only when every work, edition, manifest and chapter matches', () => {
  assert.equal(authorizeVersionedDisclosure(request()).allowed, true);
});

test('fails closed when the dependency frontier is empty or absent', () => {
  assert.equal(authorizeVersionedDisclosure(request({ frontier: [] })).code,
    'INCOMPLETE_AUTHORIZATION_CONTEXT');
  assert.equal(authorizeVersionedDisclosure(request({ frontier: undefined })).allowed, false);
});

test('blocks a cross-work disclosure when any work has insufficient progress', () => {
  const result = authorizeVersionedDisclosure(request({
    readerProgress: [progress[0], { ...progress[1], completedThroughChapter: 6 }]
  }));
  assert.equal(result.allowed, false);
  assert.equal(result.unmet[0].reason, 'CHAPTER_NOT_REACHED');
});

test('blocks edition and manifest drift even when chapter number is high', () => {
  assert.equal(authorizeVersionedDisclosure(request({
    readerProgress: [progress[0], { ...progress[1], editionId: 'other-edition' }]
  })).unmet[0].reason, 'EDITION_MISMATCH');
  assert.equal(authorizeVersionedDisclosure(request({
    readerProgress: [progress[0], { ...progress[1], manifestRevision: 'stale' }]
  })).unmet[0].reason, 'MANIFEST_MISMATCH');
});

test('rejects duplicate work dependencies and duplicate progress entries', () => {
  assert.equal(authorizeVersionedDisclosure(request({
    frontier: [frontier[0], frontier[0]]
  })).code, 'DUPLICATE_FRONTIER_WORK');
  assert.equal(authorizeVersionedDisclosure(request({
    readerProgress: [...progress, progress[0]]
  })).code, 'INVALID_PROGRESS_SNAPSHOT');
});

test('rejects malformed or negative chapter ordinals', () => {
  assert.equal(authorizeVersionedDisclosure(request({
    frontier: [{ ...frontier[0], throughChapter: -1 }]
  })).code, 'INVALID_FRONTIER');
});

test('does not expose narrative content and freezes authorization metadata', () => {
  const result = authorizeVersionedDisclosure(request());
  assert.equal(Object.isFrozen(result), true);
  assert.equal('text' in result, false);
  assert.equal('content' in result, false);
});
