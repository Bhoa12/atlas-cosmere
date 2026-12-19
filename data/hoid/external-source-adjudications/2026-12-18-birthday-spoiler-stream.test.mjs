import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const recordUrl = new URL('./2026-12-18-birthday-spoiler-stream.json', import.meta.url);

test('birthday spoiler stream remains quarantined from ordinary retrieval', async () => {
  const record = JSON.parse(await readFile(recordUrl, 'utf8'));

  assert.equal(record.schemaVersion, 1);
  assert.equal(record.event.status, 'completed');
  assert.equal(record.event.scope, 'cosmere-wide');
  assert.equal(record.event.risk, 'critical');
  assert.equal(record.adjudication.retrievalPolicy, 'quarantine');
  assert.equal(record.adjudication.ordinaryReaderRetrievalAllowed, false);
  assert.equal(record.adjudication.ingestionAllowed, false);
  assert.equal(record.adjudication.requiresHumanReview, true);
});

test('record stores provenance metadata, never transcript or narrative payload', async () => {
  const record = JSON.parse(await readFile(recordUrl, 'utf8'));

  assert.equal(record.contentHandling.transcriptStored, false);
  assert.equal(record.contentHandling.questionsStored, false);
  assert.equal(record.contentHandling.answersStored, false);
  assert.equal(record.contentHandling.narrativeClaimsStored, false);
  assert.equal(record.contentHandling.excerptsStored, false);
  assert.equal(record.contentHandling.embeddingsCreated, false);
  assert.ok(record.sources.length >= 2);
  assert.ok(record.sources.every(source => source.id && source.kind && source.url && source.trust));
  assert.equal('transcript' in record, false);
  assert.equal('answers' in record, false);
  assert.equal('excerpts' in record, false);
});
