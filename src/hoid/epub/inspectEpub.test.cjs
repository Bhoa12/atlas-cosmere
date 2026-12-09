'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectEpub, resolveArchiveHref } = require('./inspectEpub.cjs');

function fixture(overrides = {}) {
  const files = {
    'META-INF/container.xml': Buffer.from('<container/>'),
    'OPS/book.opf': Buffer.from('<package/>'),
    'OPS/ch1.xhtml': Buffer.from('<html/>')
  };
  const pkg = {
    title: 'Libro de prueba', language: 'es', identifier: 'test-edition',
    spine: [{ id: 'chapter-1', href: 'ch1.xhtml', linear: 'yes' }],
    navigation: [{ label: 'Capítulo 1', href: 'ch1.xhtml#start' }]
  };
  return {
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]),
    adapters: {
      openArchive: () => ({
        list: () => Object.keys(files),
        read: path => files[path]
      }),
      parseXml: (_xml, kind) => kind === 'container' ? { rootfile: 'OPS/book.opf' } : { ...pkg, ...overrides }
    }
  };
}

test('creates a metadata and navigation manifest without retaining chapter text', () => {
  const f = fixture();
  const result = inspectEpub(f.buffer, f.adapters);
  assert.equal(result.ok, true);
  assert.equal(result.manifest.title, 'Libro de prueba');
  assert.equal(result.manifest.sections.length, 1);
  assert.equal(result.manifest.contentStored, false);
  assert.match(result.manifest.sourceSha256, /^[a-f0-9]{64}$/);
});

test('rejects unsafe archive paths', () => {
  const f = fixture();
  f.adapters.openArchive = () => ({ list: () => ['META-INF/container.xml', '../escape'], read: () => Buffer.from('x') });
  assert.equal(inspectEpub(f.buffer, f.adapters).error.code, 'UNSAFE_ARCHIVE_PATH');
});

test('rejects missing spine targets', () => {
  const f = fixture();
  const original = f.adapters.parseXml;
  f.adapters.parseXml = (xml, kind) => kind === 'container' ? original(xml, kind) : { ...original(xml, kind), spine: [{ id: 'x', href: 'missing.xhtml' }] };
  assert.equal(inspectEpub(f.buffer, f.adapters).error.code, 'SPINE_TARGET_MISSING');
});

test('rejects oversized archives before adapter execution', () => {
  const f = fixture();
  let called = false;
  f.adapters.openArchive = () => { called = true; };
  assert.equal(inspectEpub(Buffer.alloc(20), f.adapters, { limits: { totalBytes: 10 } }).error.code, 'ARCHIVE_TOO_LARGE');
  assert.equal(called, false);
});

test('resolves safe relative paths and rejects traversal', () => {
  assert.equal(resolveArchiveHref('OPS/book.opf', 'Text/ch1.xhtml#p1'), 'OPS/Text/ch1.xhtml');
  assert.equal(resolveArchiveHref('OPS/book.opf', '../../secret'), null);
});
