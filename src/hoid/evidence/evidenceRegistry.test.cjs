'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateEvidenceRecord, createEvidenceRegistry } = require('./evidenceRegistry.cjs');

const record = (overrides = {}) => ({
  id: 'ev-1', workId: 'work-a', editionId: 'edition-1', manifestRevision: 'manifest-1',
  chapterStart: 3, chapterEnd: 5, sourceId: 'private-epub-a', sourceRevision: 'sha256:abc',
  checksum: 'sha256:def', status: 'verified', locator: { spineIndex: 4, href: 'chapter-05.xhtml' },
  ...overrides
});
const progress = { readerId: 'reader-1', completedThroughChapter: 5 };

test('accepts metadata-only evidence records', () => assert.equal(validateEvidenceRecord(record()).valid, true));
test('rejects missing provenance fields', () => assert.equal(validateEvidenceRecord(record({ checksum: '' })).code, 'MISSING_CHECKSUM'));
test('rejects invalid chapter ranges', () => assert.equal(validateEvidenceRecord(record({ chapterEnd: 2 })).code, 'INVALID_CHAPTER_RANGE'));
test('rejects passage text from registry records', () => assert.equal(validateEvidenceRecord(record({ text: 'must not be stored' })).code, 'TEXT_CONTENT_FORBIDDEN'));
test('does not expose evidence beyond reader chapter', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => [record({ chapterEnd: 6 })], verifyProvenance: async () => true });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.records.length, 0);
});
test('requires exact work, edition and manifest match', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => [record()], verifyProvenance: async () => true });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'other-edition', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.records.length, 0);
});
test('rejects revoked or unverified provenance', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => [record({ status:'revoked' })], verifyProvenance: async () => true });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.records.length, 0);
});
test('fails closed when provenance verification throws', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => [record()], verifyProvenance: async () => { throw Error('offline'); } });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.records.length, 0);
});
test('fails closed when registry is unavailable', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => { throw Error('offline'); }, verifyProvenance: async () => true });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.allowed, false);
  assert.equal(result.records.length, 0);
});
test('deduplicates evidence identifiers', async () => {
  const registry = createEvidenceRegistry({ listRecords: async () => [record(), record()], verifyProvenance: async () => true });
  const result = await registry.findAuthorized({ workId:'work-a', editionId:'edition-1', manifestRevision:'manifest-1' }, progress);
  assert.equal(result.records.length, 1);
});
