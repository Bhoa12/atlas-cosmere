'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createInMemoryReleaseStore } = require('./inMemoryReleaseStore');

function setup() {
  const store = createInMemoryReleaseStore();
  store.seedProgress({ workId: 'work-a', editionId: 'edition-a',
    revision: 3, completedThrough: 12 });
  const expectedProgress = store.readProgress('work-a', 'edition-a');
  const receipt = Object.freeze({ workId: 'work-a', editionId: 'edition-a',
    progressRevision: 3, evidenceCount: 1, review: 'approved' });
  return { store, expectedProgress, receipt };
}

test('releases only when the exact progress revision is current', () => {
  const f = setup();
  const result = f.store.publishAnswerIfCurrent({
    answer: 'Synthetic answer', receipt: f.receipt, expectedProgress: f.expectedProgress
  });
  assert.equal(result.published, true);
  assert.equal(f.store.listPublications().length, 1);
});

test('rejects a rewind or advance that occurs after review', () => {
  const f = setup();
  assert.equal(f.store.advanceProgress('work-a', 'edition-a', 3, 5), true);
  const result = f.store.publishAnswerIfCurrent({
    answer: 'Must not escape', receipt: f.receipt, expectedProgress: f.expectedProgress
  });
  assert.equal(result.published, false);
  assert.equal(result.reason, 'stale_progress');
  assert.equal(f.store.listPublications().length, 0);
});

test('compare-and-swap permits only one writer for a revision', () => {
  const f = setup();
  const first = f.store.advanceProgress('work-a', 'edition-a', 3, 13);
  const second = f.store.advanceProgress('work-a', 'edition-a', 3, 14);
  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(f.store.readProgress('work-a', 'edition-a').completedThrough, 13);
});

test('does not expose mutable internal publication state', () => {
  const f = setup();
  f.store.publishAnswerIfCurrent({
    answer: 'Synthetic answer', receipt: f.receipt, expectedProgress: f.expectedProgress
  });
  const list = f.store.listPublications();
  assert.equal(Object.isFrozen(list), true);
  assert.equal(Object.isFrozen(list[0]), true);
  assert.throws(() => { list[0].answer = 'tampered'; }, TypeError);
});

test('rejects duplicate seed and malformed progress', () => {
  const f = setup();
  assert.throws(() => f.store.seedProgress({
    workId: 'work-a', editionId: 'edition-a', revision: 0, completedThrough: 0
  }), /progress_already_seeded/);
  assert.throws(() => f.store.seedProgress({
    workId: 'work-b', editionId: 'edition-b', revision: -1, completedThrough: 0
  }), /invalid_progress_snapshot/);
});
