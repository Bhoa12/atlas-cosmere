'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateTrustedProgress, authorizeTrustedProgress } = require('./trustedProgress.cjs');

const verify = (snapshot) => snapshot.signature === 'valid-test-signature';
function snapshot(overrides = {}) {
  return {
    schemaVersion: 1, readerId: 'reader-test', revision: 7,
    issuedAt: '2026-12-12T16:00:00.000Z',
    works: [
      { workId: 'work-a', editionId: 'edition-a', manifestRevision: 'manifest-1', completedThroughChapter: 12 },
      { workId: 'work-b', editionId: 'edition-b', manifestRevision: 'manifest-3', completedThroughChapter: 4 }
    ],
    signature: 'valid-test-signature', ...overrides
  };
}
const frontier = [
  { workId: 'work-a', editionId: 'edition-a', manifestRevision: 'manifest-1', throughChapter: 10 }
];

test('accepts a structurally valid envelope with a valid injected signature verifier', () => {
  assert.equal(validateTrustedProgress(snapshot(), verify).status, 'VALID');
});
test('rejects absent verifier and unsigned/client-supplied progress', () => {
  assert.equal(validateTrustedProgress(snapshot()).status, 'INVALID_PROGRESS_CONTEXT');
  assert.equal(validateTrustedProgress(snapshot({ signature: 'forged' }), verify).reason, 'UNVERIFIED_SIGNATURE');
});
test('authorizes only when exact work, edition and manifest reach the frontier', () => {
  assert.equal(authorizeTrustedProgress(snapshot(), frontier, 7, verify).status, 'AUTHORIZED');
});
test('blocks a chapter beyond the reader progress', () => {
  const future = [{ ...frontier[0], throughChapter: 13 }];
  assert.equal(authorizeTrustedProgress(snapshot(), future, 7, verify).status, 'PROGRESS_INSUFFICIENT');
});
test('blocks missing cross-work progress', () => {
  const crossWork = [...frontier, { workId: 'work-b', editionId: 'edition-b', manifestRevision: 'manifest-3', throughChapter: 5 }];
  assert.equal(authorizeTrustedProgress(snapshot(), crossWork, 7, verify).status, 'PROGRESS_INSUFFICIENT');
});
test('rejects stale revision before disclosure', () => {
  assert.equal(authorizeTrustedProgress(snapshot(), frontier, 6, verify).reason, 'STALE_PROGRESS_REVISION');
});
test('rejects edition and manifest mismatches', () => {
  const wrong = [{ ...frontier[0], editionId: 'other-edition' }];
  assert.equal(authorizeTrustedProgress(snapshot(), wrong, 7, verify).status, 'PROGRESS_INSUFFICIENT');
});
test('rejects empty or malformed frontiers', () => {
  assert.equal(authorizeTrustedProgress(snapshot(), [], 7, verify).reason, 'MISSING_DISCLOSURE_FRONTIER');
  assert.equal(authorizeTrustedProgress(snapshot(), [{ ...frontier[0], throughChapter: 0 }], 7, verify).status, 'INVALID_PROGRESS_CONTEXT');
});
test('rejects duplicate work entries', () => {
  const s = snapshot();
  s.works.push({ ...s.works[0] });
  assert.equal(validateTrustedProgress(s, verify).reason, 'DUPLICATE_WORK_PROGRESS');
});
