'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getDeclaredBibliography, getWorkById } = require('./privateSourceCatalog.cjs');

test('expone las 17 obras declaradas en cosmere.epub sin afirmar indexación', () => {
  const catalog = getDeclaredBibliography();
  const cosmere = catalog.works.filter(work => work.sourceId === 'cosmere-epub');
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.sources.find(source => source.id === 'cosmere-epub').declaredWorkCount, 17);
  assert.equal(cosmere.length, 17);
  assert.ok(cosmere.every(work => work.status === 'declared'));
});

test('incluye los dos relatos de Roshar identificados y no inventa títulos de las cinco novelas', () => {
  const catalog = getDeclaredBibliography();
  const roshar = catalog.works.filter(work => work.sourceId === 'roshar-epub');
  assert.deepEqual(roshar.map(work => work.title), ['Danzante del Filo', 'Esquirla del amanecer']);
  assert.equal(catalog.sources.find(source => source.id === 'roshar-epub').declaredMainNovelCount, 5);
});

test('resuelve identificadores exactos y devuelve null ante obras desconocidas', () => {
  assert.equal(getWorkById('elantris').title, 'Elantris');
  assert.equal(getWorkById('not-a-work'), null);
  assert.equal(getWorkById('  '), null);
});

test('no contiene texto de capítulos ni datos de progreso', () => {
  const catalog = getDeclaredBibliography();
  assert.ok(catalog.works.every(work => !('chapter' in work) && !('progress' in work) && !('passages' in work)));
  assert.ok(catalog.sources.every(source => source.contentIndexed === false));
});
