import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const record = JSON.parse(await readFile(new URL('./2026-12-19-stormlight-prologue-timeline.json', import.meta.url), 'utf8'));

test('timeline record remains metadata-only and critically quarantined pending review', () => {
  assert.equal(record.adjudication.status, 'pending_human_review');
  assert.equal(record.adjudication.risk, 'critical');
  assert.equal(record.adjudication.retrieval, 'quarantined');
  assert.equal(record.source.url, 'https://manatoastmedia.com/an-interactive-timeline-of-the-night-gavilar-died/');
  assert.equal(record.handling.storedContent, 'metadata_only');
  assert.equal(record.handling.narrativeTextIncluded, false);
  assert.equal(record.handling.chapterLocatorsVerified, false);
});

test('cross-work Cosmere source cannot be retrieved, indexed, summarized, embedded or propagated', () => {
  assert.equal(record.scope.scopeKind, 'cosmere_cross_work');
  assert.ok(record.scope.declaredSpoilerCoverage.includes('stormlight_archive_through_wind_and_truth'));
  assert.ok(record.scope.declaredSpoilerCoverage.includes('warbreaker'));
  assert.ok(record.scope.declaredSpoilerCoverage.includes('mistborn_including_secret_history'));
  assert.equal(record.adjudication.policy.allowOrdinaryRetrieval, false);
  assert.equal(record.adjudication.policy.allowIndexing, false);
  assert.equal(record.adjudication.policy.allowSummarization, false);
  assert.equal(record.adjudication.policy.allowEmbedding, false);
  assert.equal(record.adjudication.policy.allowCrossWorkPropagation, false);
  assert.equal(record.adjudication.policy.derivativesInheritQuarantine, true);
});
