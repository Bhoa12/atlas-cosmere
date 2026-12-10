'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReaderSessionSnapshot, isSameReaderSession, authorizeChapterEvidence } = require('./readerSessionSnapshot.cjs');

const session = () => ({
  workId: 'work-a', editionId: 'edition-es-1', manifestRevision: 'manifest-7',
  chapterCount: 40, progressRevision: 'progress-12', completedOrdinal: 8
});
const locator = (chapterOrdinal, overrides = {}) => ({
  workId: 'work-a', editionId: 'edition-es-1', manifestRevision: 'manifest-7',
  chapterOrdinal, ...overrides
});

test('creates an immutable snapshot without retaining caller object', () => {
  const input = session();
  const snapshot = createReaderSessionSnapshot(input);
  input.completedOrdinal = 39;
  assert.equal(snapshot.completedOrdinal, 8);
  assert.equal(Object.isFrozen(snapshot), true);
});

test('rejects unknown, malformed and out-of-range progress', () => {
  assert.throws(() => createReaderSessionSnapshot({...session(), completedOrdinal: 41}));
  assert.throws(() => createReaderSessionSnapshot({...session(), completedOrdinal: -1}));
  assert.throws(() => createReaderSessionSnapshot({...session(), extra: true}));
});

test('rejects accessors without invoking them', () => {
  let invoked = false;
  const input = session();
  Object.defineProperty(input, 'completedOrdinal', { enumerable: true, get() { invoked = true; return 8; } });
  assert.throws(() => createReaderSessionSnapshot(input));
  assert.equal(invoked, false);
});

test('allows evidence only from the same work, edition and manifest at or before progress', () => {
  const snapshot = createReaderSessionSnapshot(session());
  assert.equal(authorizeChapterEvidence(snapshot, locator(8)), true);
  assert.equal(authorizeChapterEvidence(snapshot, locator(1)), true);
  assert.equal(authorizeChapterEvidence(snapshot, locator(9)), false);
  assert.equal(authorizeChapterEvidence(snapshot, locator(8, {workId:'work-b'})), false);
  assert.equal(authorizeChapterEvidence(snapshot, locator(8, {editionId:'edition-2'})), false);
  assert.equal(authorizeChapterEvidence(snapshot, locator(8, {manifestRevision:'manifest-old'})), false);
});

test('zero progress authorizes no chapter evidence', () => {
  const snapshot = createReaderSessionSnapshot({...session(), completedOrdinal: 0});
  assert.equal(authorizeChapterEvidence(snapshot, locator(1)), false);
});

test('detects progress or manifest changes before release', () => {
  const snapshot = createReaderSessionSnapshot(session());
  assert.equal(isSameReaderSession(snapshot, session()), true);
  assert.equal(isSameReaderSession(snapshot, {...session(), progressRevision:'progress-13'}), false);
  assert.equal(isSameReaderSession(snapshot, {...session(), manifestRevision:'manifest-8'}), false);
});
