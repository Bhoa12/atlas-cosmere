'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DENY, validateSnapshot, authorizeProgress } = require('./progressBoundary.cjs');

const catalog = {
  workA: { editionId: 'edA', manifestRevision: 'm1', maxChapter: 40 },
  workB: { editionId: 'edB', manifestRevision: 'm2', maxChapter: 30 }
};
const snapshot = {
  readerId: 'reader-1', revision: 8,
  works: [
    { workId: 'workA', editionId: 'edA', manifestRevision: 'm1', completedThroughChapter: 20 },
    { workId: 'workB', editionId: 'edB', manifestRevision: 'm2', completedThroughChapter: 6 }
  ]
};
const envelope = { snapshot, signature: 'opaque-signature', keyId: 'server-key-1' };
const requirements = [
  { workId: 'workA', editionId: 'edA', manifestRevision: 'm1', throughChapter: 18 },
  { workId: 'workB', editionId: 'm2', manifestRevision: 'm2', throughChapter: 6 }
];
const verify = value => value.signature === 'opaque-signature';

test('accepts a structurally valid snapshot against the catalog', () => {
  assert.deepEqual(validateSnapshot(snapshot, catalog), { valid: true });
});
test('rejects unknown works and mismatched manifests', () => {
  assert.equal(validateSnapshot({ ...snapshot, works: [{ ...snapshot.works[0], workId: 'unknown' }] }, catalog).code, DENY.UNKNOWN_WORK);
  assert.equal(validateSnapshot({ ...snapshot, works: [{ ...snapshot.works[0], manifestRevision: 'old' }] }, catalog).code, DENY.MANIFEST_MISMATCH);
});
test('rejects duplicate work progress entries', () => {
  assert.equal(validateSnapshot({ ...snapshot, works: [snapshot.works[0], snapshot.works[0]] }, catalog).code, DENY.INVALID_CONTEXT);
});
test('authorizes only when every cross-work requirement is met', () => {
  assert.equal(authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements, expectedRevision: 8, verifyEnvelope: verify }).authorized, true);
});
test('blocks a future chapter in any dependent work', () => {
  const future = [...requirements, { workId: 'workB', editionId: 'edB', manifestRevision: 'm2', throughChapter: 7 }];
  // Duplicate requirements are malformed rather than silently merged.
  assert.equal(authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements: future, expectedRevision: 8, verifyEnvelope: verify }).code, DENY.INVALID_CONTEXT);
  assert.equal(authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements: [requirements[0], { ...requirements[1], throughChapter: 7 }], expectedRevision: 8, verifyEnvelope: verify }).code, DENY.INSUFFICIENT_PROGRESS);
});
test('fails closed without a verifier or with an invalid signature', () => {
  assert.equal(authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements, expectedRevision: 8 }).code, DENY.INVALID_CONTEXT);
  assert.equal(authorizeProgress({ snapshotEnvelope: { ...envelope, signature: 'forged' }, catalog, requirements, expectedRevision: 8, verifyEnvelope: verify }).code, DENY.UNVERIFIED_PROGRESS);
});
test('rejects a stale revision', () => {
  assert.equal(authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements, expectedRevision: 9, verifyEnvelope: verify }).code, DENY.STALE_REVISION);
});
test('does not mutate the supplied snapshot', () => {
  const before = JSON.stringify(snapshot);
  authorizeProgress({ snapshotEnvelope: envelope, catalog, requirements, expectedRevision: 8, verifyEnvelope: verify });
  assert.equal(JSON.stringify(snapshot), before);
});
