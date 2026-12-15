'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { safeArchivePath, validateArchiveEntries } = require('./epubContainerPolicy.cjs');

const entry = (name, compressedBytes = 100, uncompressedBytes = 100, extra = {}) =>
  ({ name, compressedBytes, uncompressedBytes, ...extra });

test('accepts bounded relative paths including normal ZIP directory entries', () => {
  const result = validateArchiveEntries([
    entry('mimetype', 20, 20),
    entry('OEBPS/'),
    entry('OEBPS/content/chapter1.xhtml'),
    entry('META-INF/container.xml'),
  ]);
  assert.equal(result.entries.length, 4);
  assert.equal(result.entries[1].path, 'OEBPS/');
  assert.equal(Object.isFrozen(result.entries[0]), true);
  assert.equal(Object.isFrozen(result.entries), true);
});

test('rejects traversal, absolute, drive, URL and backslash paths', () => {
  for (const path of ['../secret', 'a/../secret', '/etc/passwd', 'C:/book', 'https://x/y', 'a\\\\b', 'a//b', 'a/./b']) {
    assert.throws(() => safeArchivePath(path));
  }
});

test('rejects duplicate and case-colliding paths', () => {
  assert.throws(() => validateArchiveEntries([
    entry('OEBPS/Chapter.xhtml'), entry('oebps/chapter.xhtml'),
  ]), { code: 'EPUB_DUPLICATE_PATH' });
});

test('enforces entry count, per-entry and total expansion budgets', () => {
  assert.throws(() => validateArchiveEntries([entry('a'), entry('b')], { maxEntries: 1 }),
    { code: 'EPUB_ENTRY_COUNT' });
  assert.throws(() => validateArchiveEntries([entry('a', 100, 1000)], { maxEntryBytes: 500 }),
    { code: 'EPUB_ENTRY_TOO_LARGE' });
  assert.throws(() => validateArchiveEntries([entry('a', 100, 400), entry('b', 100, 400)],
    { maxTotalBytes: 700 }), { code: 'EPUB_TOTAL_TOO_LARGE' });
});

test('rejects extreme compression ratios, symlinks and encrypted entries', () => {
  assert.throws(() => validateArchiveEntries([entry('a', 1, 1000)]),
    { code: 'EPUB_COMPRESSION_RATIO' });
  assert.throws(() => validateArchiveEntries([entry('a', 100, 100, { symlink: true })]),
    { code: 'EPUB_ENTRY_UNSUPPORTED' });
  assert.throws(() => validateArchiveEntries([entry('a', 100, 100, { encrypted: true })]),
    { code: 'EPUB_ENTRY_UNSUPPORTED' });
});

test('rejects malformed sizes and unsafe policy values', () => {
  assert.throws(() => validateArchiveEntries([entry('a', -1, 10)]),
    { code: 'EPUB_SIZE_INVALID' });
  assert.throws(() => validateArchiveEntries([entry('a')], { maxTotalBytes: Infinity }),
    { code: 'EPUB_LIMIT_INVALID' });
});
