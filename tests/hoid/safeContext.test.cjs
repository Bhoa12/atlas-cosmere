const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidence } = require('../../.hoid-test-build/safeContext.js');

const progress = {
  status: 'confirmed', workId: 'work-a', editionId: 'edition-a',
  throughUnit: 4, revision: 'manifest-1'
};
const evidence = {
  evidenceId: 'evidence-1', workId: 'work-a', editionId: 'edition-a',
  manifestRevision: 'manifest-1', unit: 4, verified: true
};

test('allows verified evidence at the confirmed boundary', () => {
  assert.deepEqual(authorizeEvidence(progress, evidence), {
    allowed: true, evidenceId: 'evidence-1'
  });
});

test('rejects evidence after the confirmed position', () => {
  assert.equal(authorizeEvidence(progress, { ...evidence, unit: 5 }).reason, 'beyond-progress');
});

test('rejects missing revision, stale manifest and unsafe integer positions', () => {
  assert.equal(authorizeEvidence({ ...progress, revision: '' }, evidence).reason, 'invalid-locator');
  assert.equal(authorizeEvidence(progress, { ...evidence, manifestRevision: 'manifest-0' }).reason, 'stale-manifest');
  assert.equal(authorizeEvidence(progress, { ...evidence, unit: Number.MAX_SAFE_INTEGER + 1 }).reason, 'invalid-locator');
});

test('reads changing accessor only once and denies hostile accessors', () => {
  let reads = 0;
  const changing = { ...evidence, get unit() { reads += 1; return reads === 1 ? 2 : 99; } };
  assert.deepEqual(authorizeEvidence(progress, changing), { allowed: true, evidenceId: 'evidence-1' });
  assert.equal(reads, 1);

  const hostile = { ...evidence, get editionId() { throw new Error('hostile accessor'); } };
  assert.equal(authorizeEvidence(progress, hostile).reason, 'invalid-locator');
});

test('rejects mismatched work, edition, and unverified evidence', () => {
  assert.equal(authorizeEvidence(progress, { ...evidence, workId: 'work-b' }).reason, 'wrong-work');
  assert.equal(authorizeEvidence(progress, { ...evidence, editionId: 'edition-b' }).reason, 'wrong-edition');
  assert.equal(authorizeEvidence(progress, { ...evidence, verified: false }).reason, 'unverified');
});
