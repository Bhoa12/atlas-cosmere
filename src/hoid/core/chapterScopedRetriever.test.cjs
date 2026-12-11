'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { retrieveAuthorizedEvidence } = require('./chapterScopedRetriever.cjs');

const work = {
  workId: 'mistborn-era1',
  editionId: 'edition-test',
  manifestRevision: 'manifest-1',
  chapters: [
    { chapterId: 'ch-1', ordinal: 1 },
    { chapterId: 'ch-2', ordinal: 2 },
    { chapterId: 'ch-3', ordinal: 3 }
  ]
};
const progress = {
  workId: 'mistborn-era1',
  editionId: 'edition-test',
  manifestRevision: 'manifest-1',
  completedThroughOrdinal: 2,
  revision: 'progress-r7'
};
const evidence = [
  { evidenceId: 'e1', workId: work.workId, editionId: work.editionId, manifestRevision: 'manifest-1', chapterId: 'ch-1', sourceRevision: 'src-1', summary: 'Synthetic summary one' },
  { evidenceId: 'e2', workId: work.workId, editionId: work.editionId, manifestRevision: 'manifest-1', chapterId: 'ch-3', sourceRevision: 'src-1', summary: 'Synthetic future summary' }
];

test('returns only evidence at or before completed chapter', () => {
  const result = retrieveAuthorizedEvidence({ query: 'question', work, progress, evidence });
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.evidence.map(x => x.evidenceId), ['e1']);
  assert.equal(result.progressRevision, 'progress-r7');
});

test('abstains when progress belongs to another work', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work, progress: { ...progress, workId: 'other' }, evidence }).code, 'PROGRESS_MISMATCH');
});

test('abstains when manifest revision differs', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work, progress: { ...progress, manifestRevision: 'old' }, evidence }).code, 'PROGRESS_MISMATCH');
});

test('abstains for empty query', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: ' ', work, progress, evidence }).code, 'INVALID_QUERY');
});

test('abstains when no authorized evidence exists', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work, progress, evidence: [evidence[1]] }).code, 'NO_AUTHORIZED_EVIDENCE');
});

test('rejects duplicate evidence identifiers', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work, progress, evidence: [evidence[0], evidence[0]] }).code, 'DUPLICATE_EVIDENCE');
});

test('rejects unknown chapter references', () => {
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work, progress, evidence: [{ ...evidence[0], chapterId: 'missing' }] }).code, 'UNKNOWN_CHAPTER');
});

test('rejects duplicate chapter ordinals in manifest', () => {
  const invalid = { ...work, chapters: [...work.chapters, { chapterId: 'ch-x', ordinal: 2 }] };
  assert.equal(retrieveAuthorizedEvidence({ query: 'q', work: invalid, progress, evidence }).code, 'INVALID_MANIFEST');
});

test('does not expose future evidence summaries', () => {
  const result = retrieveAuthorizedEvidence({ query: 'q', work, progress, evidence });
  assert.equal(JSON.stringify(result).includes('Synthetic future summary'), false);
});
