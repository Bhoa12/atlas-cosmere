'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReadingManifest } = require('./readingManifest.cjs');

const base = () => ({
  sourceId: 'mistborn-final-empire',
  editionId: 'epub-edition-1',
  packageMetadata: { title: 'The Final Empire', language: 'en', identifier: 'urn:test:final-empire' },
  navigation: [
    { label: 'Part One', href: 'Text/part01.xhtml', kind: 'part' },
    { label: 'Chapter 1', href: 'Text/ch01.xhtml', kind: 'chapter' }
  ]
});

test('builds a deterministic structural manifest without passage content', () => {
  const first = buildReadingManifest(base());
  const second = buildReadingManifest(base());
  assert.equal(first.digest, second.digest);
  assert.equal(first.navigation[1].ordinal, 2);
  assert.equal(Object.hasOwn(first, 'content'), false);
  assert.equal(first.metadata.title, 'The Final Empire');
});

test('rejects duplicate hrefs and traversal', () => {
  const duplicate = base();
  duplicate.navigation[1].href = duplicate.navigation[0].href;
  assert.throws(() => buildReadingManifest(duplicate), /Duplicate/);
  const traversal = base();
  traversal.navigation[0].href = '../outside.xhtml';
  assert.throws(() => buildReadingManifest(traversal), /traverse/);
});

test('rejects external URLs, malformed metadata and oversized navigation', () => {
  const external = base();
  external.navigation[0].href = 'https://example.com/book.xhtml';
  assert.throws(() => buildReadingManifest(external), /relative/);
  const badMetadata = base();
  badMetadata.packageMetadata.title = '';
  assert.throws(() => buildReadingManifest(badMetadata), /metadata/);
  const tooLarge = base();
  tooLarge.navigation = new Array(5001).fill({ label: 'x', href: 'x.xhtml' });
  assert.throws(() => buildReadingManifest(tooLarge), /bounded/);
});

test('rejects getters without invoking them', () => {
  const input = base();
  let called = false;
  Object.defineProperty(input.packageMetadata, 'title', {
    enumerable: true, get() { called = true; return 'spoofed'; }
  });
  assert.throws(() => buildReadingManifest(input), /accessors/);
  assert.equal(called, false);
});

test('rejects double-encoded traversal and encoded absolute paths', () => {
  for (const href of ['%252e%252e/outside.xhtml', '%25252e%25252e/outside.xhtml', '%2fprivate.xhtml', 'Text/%255csecret.xhtml']) {
    const input = base();
    input.navigation[0].href = href;
    assert.throws(() => buildReadingManifest(input));
  }
});
