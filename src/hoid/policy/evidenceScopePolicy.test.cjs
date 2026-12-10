'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidenceScope, filterAuthorizedEvidence } = require('./evidenceScopePolicy.cjs');

const progress = {
  workId: 'mistborn-final-empire',
  editionId: 'edition-es-1',
  completedOrdinal: 8,
  revision: 'rev-12'
};
const evidence = (chapterOrdinal, overrides = {}) => ({
  id: 'ev-' + chapterOrdinal,
  workId: progress.workId,
  editionId: progress.editionId,
  chapterOrdinal,
  ...overrides
});

test('allows evidence at or before the completed manifest ordinal', () => {
  assert.equal(authorizeEvidenceScope({ progress, evidence: evidence(8) }).allowed, true);
  assert.equal(authorizeEvidenceScope({ progress, evidence: evidence(3) }).allowed, true);
});

test('rejects future chapters', () => {
  assert.equal(authorizeEvidenceScope({ progress, evidence: evidence(9) }).reason, 'future-chapter');
});

test('rejects another work without an explicit edition grant', () => {
  const other = evidence(1, { workId: 'well-of-ascension', editionId: 'edition-es-2' });
  assert.equal(authorizeEvidenceScope({ progress, evidence: other }).reason, 'cross-work-not-authorized');
});

test('requires exact edition and respects the grant boundary', () => {
  const other = evidence(4, { workId: 'well-of-ascension', editionId: 'edition-es-2' });
  const grants = [{ workId: 'well-of-ascension', editionId: 'edition-es-2', maxChapterOrdinal: 4 }];
  assert.equal(authorizeEvidenceScope({ progress, evidence: other, grants }).allowed, true);
  assert.equal(authorizeEvidenceScope({ progress, evidence: { ...other, chapterOrdinal: 5 }, grants }).reason, 'beyond-cross-work-grant');
});

test('fails closed on missing edition, revision, or invalid ordinal', () => {
  assert.equal(authorizeEvidenceScope({ progress: { ...progress, editionId: null }, evidence: evidence(1) }).allowed, false);
  assert.equal(authorizeEvidenceScope({ progress: { ...progress, revision: '' }, evidence: evidence(1) }).allowed, false);
  assert.equal(authorizeEvidenceScope({ progress, evidence: evidence(-1) }).allowed, false);
});

test('filter partitions evidence without exposing rejected items to allowed output', () => {
  const result = filterAuthorizedEvidence({ progress, evidence: [evidence(2), evidence(99)] });
  assert.deepEqual(result.allowed.map((item) => item.id), ['ev-2']);
  assert.equal(result.rejected[0].reason, 'future-chapter');
});

test('rejects malformed top-level input', () => {
  assert.equal(filterAuthorizedEvidence(null).rejected[0].reason, 'invalid-input');
});
