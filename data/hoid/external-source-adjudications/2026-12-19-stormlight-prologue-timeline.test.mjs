import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const record = JSON.parse(await readFile(new URL('./2026-12-19-stormlight-prologue-timeline.json', import.meta.url), 'utf8'));

test('timeline record remains metadata-only and quarantined pending review', () => {
  assert.equal(record.adjudication.status, 'pending_human_review');
  assert.equal(record.adjudication.retrieval, 'quarantined');
  assert.equal(record.handling.storedContent, 'metadata_only');
  assert.equal(record.handling.narrativeTextIncluded, false);
  assert.equal(record.handling.chapterLocatorsVerified, false);
});

test('multi-work timeline cannot be propagated or used in ordinary retrieval', () => {
  assert.equal(record.scope.scopeKind, 'multi_work_collection');
  assert.equal(record.adjudication.policy.allowOrdinaryRetrieval, false);
  assert.equal(record.adjudication.policy.allowIndexing, false);
  assert.equal(record.adjudication.policy.allowSummarization, false);
  assert.equal(record.adjudication.policy.allowEmbedding, false);
  assert.equal(record.adjudication.policy.allowCrossWorkPropagation, false);
  assert.equal(record.adjudication.policy.derivativesInheritQuarantine, true);
});
