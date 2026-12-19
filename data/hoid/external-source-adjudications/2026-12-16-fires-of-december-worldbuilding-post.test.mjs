import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const record = JSON.parse(await readFile(
  new URL('./2026-12-16-fires-of-december-worldbuilding-post.json', import.meta.url),
  'utf8'
));

test('publisher disclosure is classified as minor and scoped to one work', () => {
  assert.equal(record.disclosure.present, true);
  assert.equal(record.disclosure.level, 'minor');
  assert.equal(record.disclosure.scope, 'single_work');
  assert.equal(record.disclosure.targetWorkId, 'the-fires-of-december');
});

test('article remains unavailable to ordinary retrieval until the target work is completed', () => {
  assert.equal(record.policy.ordinaryRetrieval, 'deny_until_target_work_completed');
  assert.equal(record.policy.crossWorkPropagation, 'forbidden_without_independent_review');
});

test('only provenance metadata is retained; narrative content is not ingested', () => {
  assert.equal(record.policy.metadataOnly, true);
  assert.equal(record.policy.storeArticleBody, false);
  assert.equal(record.policy.indexArticleBody, false);
  assert.equal(record.policy.createEmbeddings, false);
  assert.equal(record.review.narrativeClaimsExtracted, false);
  assert.equal(Object.hasOwn(record, 'body'), false);
  assert.equal(Object.hasOwn(record, 'summary'), false);
  assert.equal(Object.hasOwn(record, 'excerpts'), false);
});

test('unreviewed source is not promoted to trusted evidence', () => {
  assert.equal(record.review.status, 'pending_human_review');
  assert.equal(record.provenance, 'official_publisher');
});
