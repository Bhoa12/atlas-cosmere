import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const record = JSON.parse(await readFile(new URL('./2026-12-19-stormlight-prologue-timeline.json', import.meta.url), 'utf8'));

test('timeline record remains metadata-only and critically quarantined pending review', () => {
  assert.equal(record.recordVersion, 1);
  assert.equal(record.adjudication.status, 'pending_human_review');
  assert.equal(record.adjudication.risk, 'critical');
  assert.equal(record.adjudication.retrieval, 'quarantined');
  assert.equal(record.source.url, 'https://manatoastmedia.com/an-interactive-timeline-of-the-night-gavilar-died/');
  assert.equal(record.handling.storedContent, 'metadata_only');
  assert.equal(record.handling.narrativeTextIncluded, false);
  assert.equal(record.handling.chapterLocatorsVerified, false);
  assert.equal(record.handling.readerProgressRequired, true);
});

test('declared cross-work coverage is complete and cannot be narrowed to one series', () => {
  assert.equal(record.scope.scopeKind, 'cosmere_cross_work');
  assert.deepEqual(record.scope.declaredSpoilerCoverage, [
    'stormlight_archive_through_wind_and_truth',
    'warbreaker',
    'mistborn_including_secret_history'
  ]);
  assert.ok(record.scope.works.includes('wind_and_truth'));
  assert.ok(record.scope.works.includes('warbreaker'));
  assert.ok(record.scope.works.includes('arcanum_unbounded_secret_history'));
  assert.equal(new Set(record.scope.works).size, record.scope.works.length);
});

test('all retrieval and derivative paths remain fail-closed', () => {
  const policy = record.adjudication.policy;
  for (const key of [
    'allowOrdinaryRetrieval',
    'allowIndexing',
    'allowSummarization',
    'allowEmbedding',
    'allowCrossWorkPropagation'
  ]) {
    assert.equal(policy[key], false, key);
  }
  assert.equal(policy.derivativesInheritQuarantine, true);
});

test('record contains no narrative payload or unverified chapter locators', () => {
  assert.equal(record.handling.narrativeTextIncluded, false);
  assert.equal(record.handling.chapterLocatorsVerified, false);
  for (const forbidden of ['excerpt', 'passage', 'summary', 'embedding', 'chapterText', 'narrativeText']) {
    assert.equal(Object.hasOwn(record, forbidden), false, forbidden);
  }
});
