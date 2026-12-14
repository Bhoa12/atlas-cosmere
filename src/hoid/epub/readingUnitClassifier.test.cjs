'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyReadingUnits, classifyLabel } = require('./readingUnitClassifier.cjs');

const spine = [
  { index: 0, path: 'Text/a.xhtml', linear: true },
  { index: 1, path: 'Text/b.xhtml', linear: false },
  { index: 2, path: 'Text/c.xhtml', linear: true }
];
const navigation = { entries: [
  { label: 'Parte I', target: { path: 'Text/a.xhtml', fragment: null, spineIndex: 0, linear: true }, children: [
    { label: 'Capítulo 1', target: { path: 'Text/b.xhtml', fragment: 'start', spineIndex: 1, linear: false }, children: [] }
  ] },
  { label: 'Una noche decisiva', target: { path: 'Text/c.xhtml', fragment: null, spineIndex: 2, linear: true }, children: [] }
] };

test('classifies only explicit conservative labels', () => {
  assert.equal(classifyLabel('Prólogo'), 'prologue');
  assert.equal(classifyLabel('Interludio'), 'interlude');
  assert.equal(classifyLabel('Capítulo 12'), 'chapter');
  assert.equal(classifyLabel('Una noche decisiva'), 'unclassified');
  assert.equal(classifyLabel(''), 'unclassified');
});

test('preserves spine order metadata and navigation hierarchy', () => {
  const result = classifyReadingUnits({ editionId: 'edition-a', navigation, spine });
  assert.equal(result.count, 3);
  assert.equal(result.units[1].linear, false);
  assert.equal(result.units[0].kind, 'part');
  assert.equal(result.units[2].kind, 'unclassified');
  assert.equal(result.units[1].classificationBasis, 'navigation-label-only');
});

test('generates deterministic edition-scoped identifiers', () => {
  const a = classifyReadingUnits({ editionId: 'edition-a', navigation, spine });
  const b = classifyReadingUnits({ editionId: 'edition-a', navigation, spine });
  const c = classifyReadingUnits({ editionId: 'edition-b', navigation, spine });
  assert.deepEqual(a.units.map(x => x.id), b.units.map(x => x.id));
  assert.notEqual(a.units[0].id, c.units[0].id);
});

test('rejects navigation targets that disagree with the spine', () => {
  const bad = { entries: [{ label: 'Capítulo 1', target: { path: 'Text/a.xhtml', fragment: null, spineIndex: 9, linear: true }, children: [] }] };
  assert.throws(() => classifyReadingUnits({ editionId: 'edition-a', navigation: bad, spine }), /NAVIGATION_SPINE_MISMATCH/);
});

test('rejects duplicate navigation destinations', () => {
  const bad = { entries: [
    { label: 'A', target: { path: 'Text/a.xhtml', fragment: null, spineIndex: 0, linear: true }, children: [] },
    { label: 'B', target: { path: 'Text/a.xhtml', fragment: null, spineIndex: 0, linear: true }, children: [] }
  ] };
  assert.throws(() => classifyReadingUnits({ editionId: 'edition-a', navigation: bad, spine }), /DUPLICATE_READING_TARGET/);
});

test('rejects malformed or duplicate spine entries', () => {
  assert.throws(() => classifyReadingUnits({ editionId: 'x', navigation, spine: [{ index: 0, path: 'a' }, { index: 1, path: 'a' }] }), /Invalid or duplicate spine item/);
});
