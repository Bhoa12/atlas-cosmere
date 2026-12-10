'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { answerWithSafety } = require('./answerWithSafety');
const { createInMemoryReleaseStore } = require('./inMemoryReleaseStore');

function setup({ rewindBeforeRelease = false } = {}) {
  const store = createInMemoryReleaseStore();
  store.seedProgress({
    workId: 'work-a', editionId: 'edition-a',
    revision: 3, completedThrough: 12
  });
  let reads = 0;
  const adapters = {
    readProgress(workId, editionId) {
      reads += 1;
      const snapshot = store.readProgress(workId, editionId);
      if (rewindBeforeRelease && reads === 2) {
        // Queue the mutation before the coordinator resumes after its await.
        // This exercises the race after its final re-read but before the CAS.
        queueMicrotask(() => {
          assert.equal(store.advanceProgress(workId, editionId, 3, 5), true);
        });
      }
      return snapshot;
    },
    async retrieveEvidence(scope) {
      assert.equal(scope.completedThrough, 12);
      return [{ id: 'evidence-1', workId: scope.workId,
        editionId: scope.editionId, chapterOrdinal: 12 }];
    },
    async authorizeEvidence(items) { return items; },
    async generateAnswer() {
      return { answer: 'Synthetic answer', claims: [{ id: 'claim-1' }] };
    },
    async reviewAnswer() {
      return { allow: true, complete: true, spoilerFree: true, claimsSupported: true };
    },
    publishAnswerIfCurrent(payload) {
      return store.publishAnswerIfCurrent(payload);
    }
  };
  return { store, adapters };
}

const request = {
  query: 'Synthetic question',
  workId: 'work-a',
  editionId: 'edition-a'
};

test('composed coordinator publishes through the CAS store', async () => {
  const f = setup();
  const result = await answerWithSafety(request, f.adapters);
  assert.equal(result.status, 'published');
  assert.equal(f.store.listPublications().length, 1);
  assert.equal(f.store.listPublications()[0].releasedAtRevision, 3);
});

test('composed coordinator blocks a rewind between final read and CAS release', async () => {
  const f = setup({ rewindBeforeRelease: true });
  const result = await answerWithSafety(request, f.adapters);
  assert.equal(result.status, 'blocked');
  assert.equal(result.stage, 'publication');
  assert.equal(result.reason, 'publication_not_confirmed');
  assert.equal(f.store.readProgress('work-a', 'edition-a').completedThrough, 5);
  assert.equal(f.store.listPublications().length, 0);
});
