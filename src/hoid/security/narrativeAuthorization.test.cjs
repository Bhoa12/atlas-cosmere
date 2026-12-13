'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidence } = require('./narrativeAuthorization.cjs');

const progress = [{
  readerId: 'reader-1', workId: 'final-empire', editionId: 'es-1',
  manifestHash: 'manifest-a', maxAuthorizedOrdinal: 12, revision: 4
}];
const evidence = [{
  evidenceId: 'ev-1', workId: 'final-empire', editionId: 'es-1',
  manifestHash: 'manifest-a', startOrdinal: 8, endOrdinal: 12,
  verified: true, contentHash: 'sha256:abc'
}];
const run = (p = progress, e = evidence, readerId = 'reader-1') =>
  authorizeEvidence({ progressSnapshots: p, evidence: e, readerId });

test('authorizes verified evidence wholly inside the reader boundary', () => {
  assert.equal(run().allowed, true);
});
test('fails closed when evidence extends one unit beyond progress', () => {
  assert.equal(run(progress, [{ ...evidence[0], endOrdinal: 13 }]).reason,
    'EVIDENCE_BEYOND_READING_PROGRESS');
});
test('rejects evidence from a different work even if another work is read', () => {
  assert.equal(run(progress, [{ ...evidence[0], workId: 'well-of-ascension' }]).allowed, false);
});
test('rejects edition and manifest mismatches', () => {
  assert.equal(run(progress, [{ ...evidence[0], manifestHash: 'other' }]).allowed, false);
  assert.equal(run(progress, [{ ...evidence[0], editionId: 'other' }]).allowed, false);
});
test('rejects unverified evidence and missing hashes', () => {
  assert.equal(run(progress, [{ ...evidence[0], verified: false }]).allowed, false);
  assert.equal(run(progress, [{ ...evidence[0], contentHash: '' }]).allowed, false);
});
test('rejects caller-supplied progress for a different reader', () => {
  assert.equal(run(progress, evidence, 'reader-2').reason, 'INVALID_PROGRESS_SNAPSHOT');
});
test('rejects duplicate evidence IDs and ambiguous snapshots', () => {
  assert.equal(run(progress, [evidence[0], evidence[0]]).reason, 'DUPLICATE_EVIDENCE');
  assert.equal(run([...progress, progress[0]]).reason, 'AMBIGUOUS_PROGRESS_SNAPSHOT');
});
test('returns immutable authorization metadata and rejects empty evidence', () => {
  const result = run();
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.evidenceIds), true);
  assert.equal(run(progress, []).reason, 'MISSING_CONTEXT_OR_EVIDENCE');
});
