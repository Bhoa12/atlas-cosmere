import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPath } from './check-private-source-leaks.mjs';

test('rejects ebook containers regardless of case', () => {
  for (const path of ['cosmere.epub', 'Sources/BOOK.MOBI', 'private.azw3', 'novel.fb2']) {
    assert.equal(inspectPath(path, 10).allowed, false, path);
  }
});

test('rejects files committed beneath restricted source directories', () => {
  assert.equal(inspectPath('assets/private-sources/catalog.json', 100).reason, 'restricted-source-directory');
  assert.equal(inspectPath('source-dumps/notes.md', 100).allowed, false);
});

test('allows small metadata and code artifacts', () => {
  assert.equal(inspectPath('catalog/work-manifest.json', 2048).allowed, true);
  assert.equal(inspectPath('src/hoid/policy.mjs', 200000).allowed, true);
});

test('rejects oversized plain-text and structured text artifacts', () => {
  assert.equal(inspectPath('notes.txt', 65537).reason, 'text-artifact-size-limit');
  assert.equal(inspectPath('export.json', 262145).allowed, false);
});

test('rejects invalid path and size inputs', () => {
  assert.equal(inspectPath('', 1).allowed, false);
  assert.equal(inspectPath('notes.txt', Number.MAX_SAFE_INTEGER + 1).allowed, false);
  assert.equal(inspectPath('notes.txt', -1).allowed, false);
});
