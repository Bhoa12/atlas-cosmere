'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateEpubPackage } = require('./epubPackageContract.cjs');

const valid = () => ({
  packageVersion: '3.0',
  uniqueIdentifier: 'book-id',
  manifest: [
    { id: 'chapter-1', href: 'text/chapter-1.xhtml', mediaType: 'application/xhtml+xml' },
    { id: 'nav', href: 'nav.xhtml', mediaType: 'application/xhtml+xml', properties: 'nav' }
  ],
  spine: [{ idref: 'chapter-1' }]
});

test('accepts a coherent EPUB 3 package and freezes normalized records', () => {
  const result = validateEpubPackage(valid());
  assert.equal(result.navigationHref, 'nav.xhtml');
  assert.equal(result.spine[0].idref, 'chapter-1');
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.manifest));
});

test('rejects duplicate IDs and duplicate normalized hrefs', () => {
  const a = valid(); a.manifest.push({ id: 'chapter-1', href: 'text/other.xhtml', mediaType: 'application/xhtml+xml' });
  assert.throws(() => validateEpubPackage(a), /duplicate manifest id/);
  const b = valid(); b.manifest[1].href = 'TEXT/CHAPTER-1.XHTML';
  assert.throws(() => validateEpubPackage(b), /duplicate manifest href/);
});

test('rejects traversal, encoded traversal, absolute and remote hrefs', () => {
  for (const href of ['../secret', '%2e%2e/secret', '/root', 'https://example.test/a', 'a\\\\b']) {
    const pkg = valid(); pkg.manifest[0].href = href;
    assert.throws(() => validateEpubPackage(pkg));
  }
});

test('rejects unresolved and duplicate spine references', () => {
  const a = valid(); a.spine[0].idref = 'missing';
  assert.throws(() => validateEpubPackage(a), /unknown manifest id/);
  const b = valid(); b.spine.push({ idref: 'chapter-1' });
  assert.throws(() => validateEpubPackage(b), /duplicate spine idref/);
});

test('requires exactly one EPUB 3 navigation document', () => {
  const a = valid(); a.manifest[1].properties = '';
  assert.throws(() => validateEpubPackage(a), /exactly one navigation/);
  const b = valid(); b.manifest.push({ id: 'nav2', href: 'nav2.xhtml', mediaType: 'application/xhtml+xml', properties: 'nav' });
  assert.throws(() => validateEpubPackage(b), /multiple navigation/);
});

test('rejects malformed package versions and object prototypes', () => {
  const a = valid(); a.packageVersion = '1.0';
  assert.throws(() => validateEpubPackage(a), /unsupported EPUB/);
  const polluted = Object.create({ inherited: true });
  Object.assign(polluted, valid());
  assert.throws(() => validateEpubPackage(polluted), /plain object/);
});
