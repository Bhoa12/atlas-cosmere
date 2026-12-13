'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { snapshotJson } = require('./snapshotJson.cjs');

test('returns an isolated deeply frozen snapshot', () => {
  const source = { context: { chapter: 4 }, evidence: [{ id: 'synthetic-evidence' }] };
  const safe = snapshotJson(source);
  source.context.chapter = 99;
  assert.equal(safe.context.chapter, 4);
  assert.equal(Object.isFrozen(safe.context), true);
  assert.equal(Object.isFrozen(safe.evidence[0]), true);
});

test('rejects accessors without invoking them', () => {
  let invoked = false;
  const input = {};
  Object.defineProperty(input, 'readerId', { enumerable: true, get() { invoked = true; return 'reader'; } });
  assert.throws(() => snapshotJson(input), /snapshot_accessor/);
  assert.equal(invoked, false);
});

test('rejects cycles and exotic prototypes', () => {
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => snapshotJson(cyclic), /snapshot_cycle/);
  assert.throws(() => snapshotJson(new Date()), /snapshot_exotic_object/);
});

test('rejects symbols, sparse arrays, undefined and non-finite numbers', () => {
  const symbolKey = { safe: true }; symbolKey[Symbol('hidden')] = 'x';
  const sparse = []; sparse[1] = 'x';
  assert.throws(() => snapshotJson(symbolKey), /snapshot_symbol_key/);
  assert.throws(() => snapshotJson(sparse), /snapshot_sparse_or_extended_array/);
  assert.throws(() => snapshotJson({ value: undefined }), /snapshot_non_json_value/);
  assert.throws(() => snapshotJson({ value: Infinity }), /snapshot_non_finite_number/);
});

test('enforces depth, node and string limits', () => {
  assert.throws(() => snapshotJson({ a: { b: 1 } }, { maxDepth: 1 }), /snapshot_limit_exceeded/);
  assert.throws(() => snapshotJson([1, 2, 3], { maxNodes: 2 }), /snapshot_limit_exceeded/);
  assert.throws(() => snapshotJson('abcd', { maxStringLength: 3 }), /snapshot_string_limit_exceeded/);
});

test('provider mutation cannot change the host-owned snapshot', () => {
  const trusted = { progress: { completedThroughChapter: 8 }, evidence: [{ endChapter: 6 }] };
  const providerInput = snapshotJson(trusted);
  try { providerInput.progress.completedThroughChapter = 900; } catch {}
  try { providerInput.evidence[0].endChapter = 900; } catch {}
  assert.equal(trusted.progress.completedThroughChapter, 8);
  assert.equal(trusted.evidence[0].endChapter, 6);
  assert.equal(providerInput.progress.completedThroughChapter, 8);
});
