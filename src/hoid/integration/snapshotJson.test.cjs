'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { snapshotJson } = require('./snapshotJson.cjs');

test('detaches and deeply freezes nested provider input', () => {
  const source = { context: { ceilings: { work: 7 } }, evidence: [{ id: 'e1' }] };
  const copy = snapshotJson(source);
  assert.notEqual(copy, source);
  assert.notEqual(copy.context, source.context);
  assert.equal(Object.isFrozen(copy.context.ceilings), true);
  assert.throws(() => { copy.context.ceilings.work = 99; }, TypeError);
  source.context.ceilings.work = 2;
  assert.equal(copy.context.ceilings.work, 7);
});

test('rejects accessors without invoking them', () => {
  let invoked = false;
  const value = {};
  Object.defineProperty(value, 'secret', { enumerable: true, get() { invoked = true; return 'x'; } });
  assert.throws(() => snapshotJson(value), /accessor/);
  assert.equal(invoked, false);
});

test('rejects cycles, sparse arrays, symbols and non-finite numbers', () => {
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => snapshotJson(cyclic), /cyclic/);
  assert.throws(() => snapshotJson([, 1]), /sparse/);
  assert.throws(() => snapshotJson({ [Symbol('x')]: 1 }), /symbol/);
  assert.throws(() => snapshotJson({ x: Infinity }), /non_json/);
});

test('enforces depth and node budgets', () => {
  assert.throws(() => snapshotJson({ a: { b: 1 } }, { maxDepth: 1 }), /snapshot_limit/);
  assert.throws(() => snapshotJson([1, 2, 3], { maxNodes: 2 }), /snapshot_limit/);
});
