'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProgressSnapshot, authorizeProgress } = require('./authoritativeProgress.cjs');

const snapshot = () => ({
  schemaVersion: 1,
  readerId: 'reader-test',
  revision: 7,
  works: [
    { workId: 'work-a', editionId: 'edition-a', manifestRevision: 'manifest-3', completedThroughChapter: 12 },
    { workId: 'work-b', editionId: 'edition-b', manifestRevision: 'manifest-2', completedThroughChapter: 4 }
  ]
});
const frontier = [{ workId: 'work-a', editionId: 'edition-a', manifestRevision: 'manifest-3', throughChapter: 10 }];

test('accepts a structurally valid progress snapshot', () => assert.equal(validateProgressSnapshot(snapshot()).ok, true));
test('authorizes when the exact work, edition and manifest meet the frontier', () => {
  assert.deepEqual(authorizeProgress(snapshot(), frontier), { allowed: true, code: 'AUTHORIZED', snapshotRevision: 7 });
});
test('blocks a chapter beyond confirmed progress', () => {
  assert.equal(authorizeProgress(snapshot(), [{ ...frontier[0], throughChapter: 13 }]).code, 'PROGRESS_INSUFFICIENT');
});
test('blocks an unknown work rather than treating it as read', () => {
  assert.equal(authorizeProgress(snapshot(), [{ ...frontier[0], workId: 'unknown' }]).allowed, false);
});
test('blocks edition and manifest mismatches', () => {
  assert.equal(authorizeProgress(snapshot(), [{ ...frontier[0], editionId: 'other-edition' }]).allowed, false);
  assert.equal(authorizeProgress(snapshot(), [{ ...frontier[0], manifestRevision: 'old-manifest' }]).allowed, false);
});
test('rejects empty or malformed frontiers', () => {
  assert.equal(authorizeProgress(snapshot(), []).code, 'INVALID_PROGRESS_CONTEXT');
  assert.equal(authorizeProgress(snapshot(), null).code, 'INVALID_PROGRESS_CONTEXT');
});
test('rejects missing progress, invalid revisions and duplicate work identities', () => {
  assert.equal(validateProgressSnapshot(null).ok, false);
  const bad = snapshot(); bad.revision = 0;
  assert.equal(authorizeProgress(bad, frontier).allowed, false);
  const duplicate = snapshot(); duplicate.works.push({ ...duplicate.works[0] });
  assert.equal(validateProgressSnapshot(duplicate).ok, false);
});
test('requires every cross-book dependency to be satisfied', () => {
  const multi = [...frontier, { workId: 'work-b', editionId: 'edition-b', manifestRevision: 'manifest-2', throughChapter: 5 }];
  assert.equal(authorizeProgress(snapshot(), multi).code, 'PROGRESS_INSUFFICIENT');
});
test('returns immutable decisions and does not mutate caller data', () => {
  const input = snapshot();
  const before = JSON.stringify(input);
  const decision = authorizeProgress(input, frontier);
  assert.equal(Object.isFrozen(decision), true);
  assert.equal(JSON.stringify(input), before);
});
