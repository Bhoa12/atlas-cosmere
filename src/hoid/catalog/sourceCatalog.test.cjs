'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { COSMERE_WORKS, ROSHAR_SOURCES, DEFAULT_SOURCE_CATALOG, createSourceCatalog } = require('./sourceCatalog.cjs');

test('contains the 17 declared cosmere.epub index entries', () => {
  assert.equal(COSMERE_WORKS.length, 17);
  assert.equal(new Set(COSMERE_WORKS.map(x => x.id)).size, 17);
});

test('records Roshar source scope without inventing the five novel titles', () => {
  const main = ROSHAR_SOURCES.find(x => x.id === 'roshar_main_novels');
  assert.equal(main.declaredMemberCount, 5);
  assert.equal(ROSHAR_SOURCES.length, 3);
  assert.equal(ROSHAR_SOURCES.some(x => x.id === 'edgedancer'), true);
  assert.equal(ROSHAR_SOURCES.some(x => x.id === 'dawnshard'), true);
});

test('marks every entry as declared metadata, not ingested evidence', () => {
  for (const entry of DEFAULT_SOURCE_CATALOG) {
    assert.equal(entry.metadataStatus, 'declared-index');
    assert.equal(entry.sourceKind, 'private-epub');
    assert.equal('chapterCount' in entry, false);
    assert.equal('content' in entry, false);
  }
});

test('returns a detached immutable catalog', () => {
  const input = [{ id: 'sample', title: 'Sample', collection: 'test', sourceKind: 'private-epub', metadataStatus: 'declared-index' }];
  const catalog = createSourceCatalog({ cosmereWorks: input, rosharSources: [] });
  input[0].title = 'mutated';
  assert.equal(catalog[0].title, 'Sample');
  assert.equal(Object.isFrozen(catalog), true);
  assert.equal(Object.isFrozen(catalog[0]), true);
});

test('rejects duplicate IDs and malformed entries', () => {
  const item = { id: 'same', title: 'Same', collection: 'test', sourceKind: 'private-epub', metadataStatus: 'declared-index' };
  assert.throws(() => createSourceCatalog({ cosmereWorks: [item, item], rosharSources: [] }), /Duplicate/);
  assert.throws(() => createSourceCatalog({ cosmereWorks: [{ ...item, title: '' }], rosharSources: [] }), /Invalid/);
});

test('rejects unsupported claims about declared member counts', () => {
  const item = { id: 'sample', title: 'Sample', collection: 'test', sourceKind: 'private-epub', metadataStatus: 'declared-index', declaredMemberCount: 0 };
  assert.throws(() => createSourceCatalog({ cosmereWorks: [item], rosharSources: [] }), /member count/);
});
