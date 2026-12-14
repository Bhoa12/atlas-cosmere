'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { safeEntryName, readSafeZip, locateEpubPackage, crc32 } = require('./safeZipReader.cjs');

test('accepts safe relative EPUB resource paths', () => {
  assert.equal(safeEntryName('OEBPS/chapter-1.xhtml'), 'OEBPS/chapter-1.xhtml');
});

test('rejects traversal and encoded traversal', () => {
  for (const value of ['../secret', '%2e%2e/secret', '%252e%252e/secret', '/absolute', 'C:/secret', 'a\\b']) {
    assert.throws(() => safeEntryName(value));
  }
});

test('rejects malformed or undersized archives', () => {
  assert.throws(() => readSafeZip(Buffer.alloc(10)));
  assert.throws(() => readSafeZip(Buffer.from('not a zip archive')));
});

test('enforces archive byte limits before parsing', () => {
  assert.throws(() => readSafeZip(Buffer.alloc(22), { maxArchiveBytes: 16 }), /size outside limits/);
});

test('requires a parsed entry map for package discovery', () => {
  assert.throws(() => locateEpubPackage([]), /Map/);
});

test('rejects absent container.xml rather than guessing package location', () => {
  assert.throws(() => locateEpubPackage(new Map()), /container.xml is missing/);
});

test('computes standard CRC-32 for integrity verification', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});
