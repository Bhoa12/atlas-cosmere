'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAtomicResponseReleaseGate } = require('./createAtomicResponseReleaseGate.cjs');

const snapshot = Object.freeze({ readerId: 'reader-1', progressRevision: 7, snapshotId: 'snap-7' });
const envelope = () => ({
  snapshot,
  claims: [{ claimId: 'claim-1', dependencies: [{ workId: 'work-a' }] }],
  response: { text: 'A supported explanation.', kind: 'explanation' },
  evidenceDigests: ['a'.repeat(64)]
});
const allowed = async () => ({ allowed: true, code: 'AUTHORIZED' });
const committed = async command => ({ committed: true, currentRevision: command.expectedProgressRevision });

test('publishes the whole response after every claim is authorized', async () => {
  let received;
  const release = createAtomicResponseReleaseGate({
    authorizeClaim: allowed,
    publisher: { publishIfRevisionMatches: async command => { received = command; return committed(command); } }
  });
  assert.deepEqual(await release(envelope()), { published: true, code: 'PUBLISHED', revision: 7 });
  assert.equal(received.expectedProgressRevision, 7);
  assert.deepEqual(received.claimIds, ['claim-1']);
});

test('denies the entire response when any claim is not authorized', async () => {
  let writes = 0;
  const release = createAtomicResponseReleaseGate({
    authorizeClaim: async claim => ({ allowed: claim.claimId === 'claim-1', code: claim.claimId === 'claim-1' ? 'AUTHORIZED' : 'BEYOND_PROGRESS' }),
    publisher: { publishIfRevisionMatches: async command => { writes++; return committed(command); } }
  });
  const input = envelope();
  input.claims.push({ claimId: 'claim-2', dependencies: [{ workId: 'work-b' }] });
  assert.equal((await release(input)).code, 'CLAIM_NOT_AUTHORIZED');
  assert.equal(writes, 0);
});

test('denies publication when progress changed after generation', async () => {
  const release = createAtomicResponseReleaseGate({
    authorizeClaim: allowed,
    publisher: { publishIfRevisionMatches: async () => ({ committed: false, currentRevision: 8 }) }
  });
  assert.equal((await release(envelope())).code, 'PROGRESS_REVISION_CONFLICT');
});

test('denies duplicate claims, empty claims and invalid evidence digests', async () => {
  const release = createAtomicResponseReleaseGate({
    authorizeClaim: allowed,
    publisher: { publishIfRevisionMatches: committed }
  });
  const duplicate = envelope();
  duplicate.claims.push(duplicate.claims[0]);
  assert.equal((await release(duplicate)).code, 'INVALID_OR_DUPLICATE_CLAIM');
  const empty = envelope(); empty.claims = [];
  assert.equal((await release(empty)).code, 'INVALID_RELEASE_ENVELOPE');
  const badDigest = envelope(); badDigest.evidenceDigests = ['not-a-sha256'];
  assert.equal((await release(badDigest)).code, 'INVALID_RELEASE_ENVELOPE');
});

test('fails closed if authorization or atomic persistence is unavailable', async () => {
  const authFailure = createAtomicResponseReleaseGate({
    authorizeClaim: async () => { throw new Error('offline'); },
    publisher: { publishIfRevisionMatches: committed }
  });
  assert.equal((await authFailure(envelope())).code, 'AUTHORIZATION_UNAVAILABLE');
  const dbFailure = createAtomicResponseReleaseGate({
    authorizeClaim: allowed,
    publisher: { publishIfRevisionMatches: async () => { throw new Error('offline'); } }
  });
  assert.equal((await dbFailure(envelope())).code, 'ATOMIC_PUBLICATION_UNAVAILABLE');
});

test('authorization receives immutable detached snapshots and accessors are never executed', async () => {
  const input = envelope();
  let getterCalls = 0;
  Object.defineProperty(input, 'unexpected', { enumerable: true, get() { getterCalls++; return 'unsafe'; } });
  const guarded = createAtomicResponseReleaseGate({
    authorizeClaim: async (claim, progressSnapshot) => {
      assert.equal(Object.isFrozen(claim), true);
      assert.equal(Object.isFrozen(progressSnapshot), true);
      assert.equal(Object.isFrozen(claim.dependencies), true);
      assert.throws(() => { progressSnapshot.progressRevision = 99; }, TypeError);
      return { allowed: true, code: 'AUTHORIZED' };
    },
    publisher: { publishIfRevisionMatches: committed }
  });
  assert.equal((await guarded(input)).code, 'INVALID_RELEASE_ENVELOPE');
  assert.equal(getterCalls, 0);
});
