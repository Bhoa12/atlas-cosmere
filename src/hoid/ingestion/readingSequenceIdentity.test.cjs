'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReadingSequence } = require('./readingSequenceIdentity.cjs');

const base = {
  workId: 'mistborn-era-1',
  editionId: 'private-edition-1',
  manifestDigest: 'a'.repeat(64),
  manifestItems: [
    { id: 'cover', href: 'text/cover.xhtml', mediaType: 'application/xhtml+xml' },
    { id: 'c1', href: 'text/chapter-01.xhtml', mediaType: 'application/xhtml+xml' },
    { id: 'c2', href: 'text/chapter-02.xhtml', mediaType: 'application/xhtml+xml' }
  ],
  spine: [{ idref: 'cover' }, { idref: 'c1' }, { idref: 'c2' }],
  navLabels: [
    { href: 'text/chapter-01.xhtml', label: 'Capítulo 1' },
    { href: 'text/chapter-02.xhtml', label: 'Capítulo 2' }
  ]
};

test('creates ordered stable identities without guessing chapter semantics', () => {
  const first = buildReadingSequence(base);
  const second = buildReadingSequence(base);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map((unit) => unit.ordinal), [0, 1, 2]);
  assert.equal(first[0].unitKind, 'reading-unit');
  assert.equal(first[1].navigationLabel, 'Capítulo 1');
  assert.match(first[1].unitId, /^ru_[a-f0-9]{64}$/);
  assert.ok(Object.isFrozen(first) && Object.isFrozen(first[1]));
});

test('identity changes when edition or verified manifest changes', () => {
  const original = buildReadingSequence(base)[1].unitId;
  assert.notEqual(original, buildReadingSequence({ ...base, editionId: 'edition-2' })[1].unitId);
  assert.notEqual(original, buildReadingSequence({ ...base, manifestDigest: 'b'.repeat(64) })[1].unitId);
});

test('rejects duplicate ids, duplicate spine entries and missing references', () => {
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: [...base.manifestItems, base.manifestItems[1]] }), /duplicate manifest id/);
  assert.throws(() => buildReadingSequence({ ...base, spine: [{ idref: 'c1' }, { idref: 'c1' }] }), /duplicate spine idref/);
  assert.throws(() => buildReadingSequence({ ...base, spine: [{ idref: 'missing' }] }), /missing manifest item/);
});

test('rejects traversal and non-package-relative hrefs', () => {
  const badItems = [{ id: 'x', href: '../outside.xhtml', mediaType: 'application/xhtml+xml' }];
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: badItems, spine: [{ idref: 'x' }] }), /unsafe path segment/);
  const absolute = [{ id: 'x', href: '/outside.xhtml', mediaType: 'application/xhtml+xml' }];
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: absolute, spine: [{ idref: 'x' }] }), /package-relative/);
});

test('rejects non-XHTML spine resources and accessor-backed records', () => {
  const image = [{ id: 'x', href: 'images/cover.jpg', mediaType: 'image/jpeg' }];
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: image, spine: [{ idref: 'x' }] }), /must be XHTML/);
  const accessor = {};
  Object.defineProperty(accessor, 'id', { enumerable: true, get() { return 'c1'; } });
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: [accessor], spine: [] }), /data properties/);
});

test('rejects sparse arrays, accessor indices and custom array properties', () => {
  const sparse = base.spine.slice();
  delete sparse[1];
  assert.throws(() => buildReadingSequence({ ...base, spine: sparse }), /holes or accessors/);
  const accessorArray = base.spine.slice();
  Object.defineProperty(accessorArray, '1', { enumerable: true, get() { return { idref: 'c1' }; } });
  assert.throws(() => buildReadingSequence({ ...base, spine: accessorArray }), /holes or accessors/);
  const decorated = base.manifestItems.slice();
  decorated.extra = true;
  assert.throws(() => buildReadingSequence({ ...base, manifestItems: decorated }), /custom or symbol/);
});

test('rejects percent-encoded traversal, separators and malformed escapes', () => {
  for (const href of ['%2e%2e/outside.xhtml', 'text/%2E%2E/outside.xhtml', 'text/a%2fb.xhtml', 'text/a%5cb.xhtml', 'text/%ZZ.xhtml']) {
    const manifestItems = [{ id: 'x', href, mediaType: 'application/xhtml+xml' }];
    assert.throws(() => buildReadingSequence({ ...base, manifestItems, spine: [{ idref: 'x' }] }), /encoded unsafe|malformed percent/);
  }
});

test('rejects unknown input fields and control characters in labels', () => {
  assert.throws(() => buildReadingSequence({ ...base, trusted: true }), /unknown properties/);
  const navLabels = [{ href: 'text/chapter-01.xhtml', label: 'Chapter\u0085One' }];
  assert.throws(() => buildReadingSequence({ ...base, navLabels }), /without controls/);
});
