'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeProgress, authorizeEvidence, filterAuthorizedEvidence } = require('./readingPolicy.cjs');

const progress = Object.freeze({
  workId: 'mistborn-final-empire',
  editionId: 'es-edition-a',
  manifestRevision: 'manifest-1',
  progressRevision: 4,
  completedOrdinal: 8
});
const evidence = overrides => ({
  evidenceId: 'ev-1',
  workId: progress.workId,
  editionId: progress.editionId,
  manifestRevision: progress.manifestRevision,
  chapterOrdinal: 8,
  ...overrides
});

test('accepts evidence at or before the completed ordinal', () => {
  assert.equal(authorizeEvidence({ evidence: evidence({ chapterOrdinal: 3 }), activeProgress: progress }).allowed, true);
  assert.equal(authorizeEvidence({ evidence: evidence({ chapterOrdinal: 8 }), activeProgress: progress }).allowed, true);
});

test('rejects future chapters and malformed ordinals', () => {
  assert.equal(authorizeEvidence({ evidence: evidence({ chapterOrdinal: 9 }), activeProgress: progress }).reason, 'chapter-ahead-of-progress');
  assert.equal(authorizeEvidence({ evidence: evidence({ chapterOrdinal: 0 }), activeProgress: progress }).allowed, false);
});

test('rejects edition and manifest mismatches', () => {
  assert.equal(authorizeEvidence({ evidence: evidence({ editionId: 'other' }), activeProgress: progress }).reason, 'work-or-edition-not-authorized');
  assert.equal(authorizeEvidence({ evidence: evidence({ manifestRevision: 'old' }), activeProgress: progress }).reason, 'manifest-revision-mismatch');
});

test('requires a separate explicit grant for another work', () => {
  const other = evidence({ workId: 'warbreaker', editionId: 'es-b', manifestRevision: 'wb-2', chapterOrdinal: 2 });
  assert.equal(authorizeEvidence({ evidence: other, activeProgress: progress }).allowed, false);
  const grant = { workId: 'warbreaker', editionId: 'es-b', manifestRevision: 'wb-2', progressRevision: 2, completedOrdinal: 2 };
  assert.equal(authorizeEvidence({ evidence: other, activeProgress: progress, grants: [grant] }).allowed, true);
  assert.equal(authorizeEvidence({ evidence: { ...other, chapterOrdinal: 3 }, activeProgress: progress, grants: [grant] }).allowed, false);
});

test('fails closed on malformed progress and evidence', () => {
  assert.throws(() => normalizeProgress({ ...progress, completedOrdinal: -1 }), /completedOrdinal/);
  assert.equal(authorizeEvidence({ evidence: { ...evidence(), extra: true }, activeProgress: progress }).allowed, false);
  assert.equal(authorizeEvidence({ evidence: evidence(), activeProgress: null }).allowed, false);
});

test('returns immutable decisions and partitions evidence', () => {
  const result = filterAuthorizedEvidence({
    activeProgress: progress,
    evidence: [evidence({ chapterOrdinal: 4 }), evidence({ chapterOrdinal: 12 })]
  });
  assert.equal(result.allowed.length, 1);
  assert.equal(result.rejected.length, 1);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.allowed), true);
});
