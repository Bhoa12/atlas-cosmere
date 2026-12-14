'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeProgressSnapshot } = require('./progressContract.cjs');

const manifest = Object.freeze({
  workId: 'work-a',
  editionId: 'edition-2',
  digest: 'sha256:manifest',
  unitIds: Object.freeze(['u-1', 'u-2', 'u-interlude', 'u-4'])
});
const base = {
  readerId: 'reader-a',
  workId: 'work-a',
  editionId: 'edition-2',
  manifestDigest: 'sha256:manifest',
  revision: 3,
  completedUnitIds: ['u-1', 'u-4']
};

test('accepts explicit completion with gaps without inferring skipped units', () => {
  const result = normalizeProgressSnapshot(base, manifest);
  assert.deepEqual(result.completedUnitIds, ['u-1', 'u-4']);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.completedUnitIds), true);
});

test('rejects another work, edition, or manifest digest', () => {
  for (const patch of [
    { workId: 'work-b' }, { editionId: 'edition-3' }, { manifestDigest: 'sha256:other' }
  ]) assert.throws(() => normalizeProgressSnapshot({ ...base, ...patch }, manifest));
});

test('rejects unknown and duplicate completed units', () => {
  assert.throws(() => normalizeProgressSnapshot({ ...base, completedUnitIds: ['u-1', 'future'] }, manifest));
  assert.throws(() => normalizeProgressSnapshot({ ...base, completedUnitIds: ['u-1', 'u-1'] }, manifest));
});

test('rejects invalid revisions and unknown fields', () => {
  assert.throws(() => normalizeProgressSnapshot({ ...base, revision: 0 }, manifest));
  assert.throws(() => normalizeProgressSnapshot({ ...base, guessedFrontier: 99 }, manifest));
});

test('rejects accessors without invoking them', () => {
  let invoked = false;
  const malicious = { ...base };
  Object.defineProperty(malicious, 'revision', { enumerable: true, get() { invoked = true; return 3; } });
  assert.throws(() => normalizeProgressSnapshot(malicious, manifest));
  assert.equal(invoked, false);
});

test('rejects C0, DEL, and C1 control characters in identifiers', () => {
  for (const readerId of ['reader\nforged', 'reader\u007f forged', 'reader\u0085forged', 'reader\u009fforged']) {
    assert.throws(() => normalizeProgressSnapshot({ ...base, readerId }, manifest));
  }
});

test('rejects sparse arrays and array accessors without invoking them', () => {
  const sparse = ['u-1', 'u-4'];
  delete sparse[1];
  assert.throws(() => normalizeProgressSnapshot({ ...base, completedUnitIds: sparse }, manifest));
  let invoked = false;
  const accessor = ['u-1'];
  Object.defineProperty(accessor, '1', { enumerable: true, get() { invoked = true; return 'u-4'; } });
  accessor.length = 2;
  assert.throws(() => normalizeProgressSnapshot({ ...base, completedUnitIds: accessor }, manifest));
  assert.equal(invoked, false);
});

test('rejects duplicate IDs in the manifest', () => {
  assert.throws(() => normalizeProgressSnapshot(base, { ...manifest, unitIds: ['u-1', 'u-1'] }));
});
