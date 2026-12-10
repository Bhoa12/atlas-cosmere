'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProgress, applyProgressEvent } = require('./progressLedger.cjs');

const manifest = { workId: 'mistborn-final-empire', editionId: 'edition-a', chapterCount: 40 };
const initial = {
  schemaVersion: 1, workId: manifest.workId, editionId: manifest.editionId,
  revision: 3, completedThrough: 7, currentLocator: 'chapter-8',
  updatedAt: '2026-12-10T00:00:00.000Z'
};
const event = (overrides = {}) => ({
  expectedRevision: 3, action: 'complete_through', chapterOrdinal: 8,
  currentLocator: 'chapter-9', updatedAt: '2026-12-10T00:05:00.000Z',
  ...overrides
});

test('validates a versioned per-edition progress record', () => {
  assert.equal(validateProgress(initial).ok, true);
});

test('rejects stale writes using revision compare-and-swap', () => {
  assert.deepEqual(applyProgressEvent(initial, event({ expectedRevision: 2 }), manifest),
    { ok: false, reason: 'revision_conflict' });
});

test('advances completion only through manifest-bounded ordinals', () => {
  const result = applyProgressEvent(initial, event(), manifest);
  assert.equal(result.ok, true);
  assert.equal(result.value.completedThrough, 8);
  assert.equal(result.value.revision, 4);
  assert.equal(initial.completedThrough, 7);
});

test('rejects a chapter outside the verified edition manifest', () => {
  assert.equal(applyProgressEvent(initial, event({ chapterOrdinal: 40 }), manifest).reason,
    'manifest_mismatch');
});

test('rejects cross-work or cross-edition manifests', () => {
  assert.equal(applyProgressEvent(initial, event(), { ...manifest, editionId: 'other' }).reason,
    'manifest_mismatch');
});

test('rewind lowers the safe frontier and increments revision', () => {
  const result = applyProgressEvent(initial, event({
    action: 'rewind_to', chapterOrdinal: 5
  }), manifest);
  assert.equal(result.ok, true);
  assert.equal(result.value.completedThrough, 4);
  assert.equal(result.value.revision, 4);
});

test('rejects accessor-backed and unknown input properties', () => {
  const hostile = { ...initial };
  Object.defineProperty(hostile, 'revision', { enumerable: true, get() { throw Error('no'); } });
  assert.equal(validateProgress(hostile).ok, false);
  assert.equal(validateProgress({ ...initial, admin: true }).ok, false);
});
