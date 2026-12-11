'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { snapshotJson } = require('./modelBoundarySnapshot.cjs');

test('copies and deeply freezes plain JSON data', () => {
  const input = { messages: [{ role: 'user', content: 'hello' }] };
  const result = snapshotJson(input);
  assert.equal(result.ok, true);
  assert.notEqual(result.value, input);
  assert.equal(Object.isFrozen(result.value.messages[0]), true);
  assert.equal(Object.getPrototypeOf(result.value), null);
});

test('rejects a proxy before running its traps', () => {
  let touched = false;
  const input = new Proxy({}, {
    ownKeys() { touched = true; throw new Error('trap'); },
    getPrototypeOf() { touched = true; throw new Error('trap'); }
  });
  const result = snapshotJson(input);
  assert.equal(result.error, 'snapshot:proxy_rejected');
  assert.equal(touched, false);
});

test('rejects revoked proxies', () => {
  const revocable = Proxy.revocable({}, {});
  revocable.revoke();
  assert.equal(snapshotJson(revocable.proxy).error, 'snapshot:proxy_rejected');
});

test('rejects accessors without invoking them', () => {
  let invoked = false;
  const input = {};
  Object.defineProperty(input, 'secret', { enumerable: true, get() { invoked = true; return 'x'; } });
  assert.equal(snapshotJson(input).error, 'snapshot:accessor_or_hidden_property');
  assert.equal(invoked, false);
});

test('rejects hidden and symbol properties', () => {
  const hidden = {};
  Object.defineProperty(hidden, 'x', { value: 1 });
  assert.equal(snapshotJson(hidden).error, 'snapshot:accessor_or_hidden_property');
  assert.equal(snapshotJson({ [Symbol('x')]: 1 }).error, 'snapshot:symbol_key');
});

test('rejects sparse arrays, cycles and custom prototypes', () => {
  assert.equal(snapshotJson(new Array(2)).error, 'snapshot:sparse_or_extended_array');
  const cycle = {}; cycle.self = cycle;
  assert.equal(snapshotJson(cycle).error, 'snapshot:circular_reference');
  assert.equal(snapshotJson(Object.create({ inherited: true })).error, 'snapshot:prototype_rejected');
});

test('enforces depth, node and string limits', () => {
  assert.equal(snapshotJson({ a: { b: 1 } }, { maxDepth: 1 }).error, 'snapshot:depth_limit');
  assert.equal(snapshotJson([1, 2], { maxNodes: 2 }).error, 'snapshot:node_limit');
  assert.equal(snapshotJson('long', { maxStringLength: 2 }).error, 'snapshot:string_limit');
});

test('rejects hostile limit objects without invoking getters or proxy traps', () => {\n  let invoked = false;\n  const limits = {};\n  Object.defineProperty(limits, 'maxNodes', { enumerable: true, get() { invoked = true; return 10; } });\n  assert.equal(snapshotJson({}, limits).error, 'snapshot:invalid_limits');\n  assert.equal(invoked, false);\n  const hostile = new Proxy({}, { ownKeys() { invoked = true; throw new Error('trap'); } });\n  assert.equal(snapshotJson({}, hostile).error, 'snapshot:invalid_limits');\n  assert.equal(invoked, false);\n});\n\ntest('rejects invalid limits and non-JSON values', () => {
  assert.equal(snapshotJson({}, { maxNodes: 0 }).error, 'snapshot:invalid_limits');
  assert.equal(snapshotJson(Number.NaN).error, 'snapshot:non_finite_number');
  assert.equal(snapshotJson(() => {}).error, 'snapshot:non_json_value');
});
