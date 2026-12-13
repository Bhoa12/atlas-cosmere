'use strict';

/**
 * Create an isolated, deeply frozen JSON snapshot before crossing the
 * untrusted model-provider boundary. Reject accessors, cycles, exotic
 * prototypes, symbols, sparse arrays, non-finite numbers and oversized data.
 */
const DEFAULTS = Object.freeze({ maxDepth: 12, maxNodes: 10000, maxStringLength: 1000000 });

function snapshotJson(value, options = {}) {
  const limits = { ...DEFAULTS, ...options };
  let nodes = 0;
  const ancestors = new WeakSet();

  function visit(input, depth) {
    nodes += 1;
    if (nodes > limits.maxNodes || depth > limits.maxDepth) throw new TypeError('snapshot_limit_exceeded');
    if (input === null || typeof input === 'boolean') return input;
    if (typeof input === 'string') {
      if (input.length > limits.maxStringLength) throw new TypeError('snapshot_string_limit_exceeded');
      return input;
    }
    if (typeof input === 'number') {
      if (!Number.isFinite(input)) throw new TypeError('snapshot_non_finite_number');
      return input;
    }
    if (typeof input !== 'object') throw new TypeError('snapshot_non_json_value');
    if (ancestors.has(input)) throw new TypeError('snapshot_cycle');
    ancestors.add(input);
    let output;
    if (Array.isArray(input)) {
      if (Object.getPrototypeOf(input) !== Array.prototype || Object.getOwnPropertySymbols(input).length) {
        throw new TypeError('snapshot_invalid_array');
      }
      const keys = Object.keys(input);
      if (keys.length !== input.length || keys.some((key, index) => key !== String(index))) {
        throw new TypeError('snapshot_sparse_or_extended_array');
      }
      output = input.map(item => visit(item, depth + 1));
    } else {
      const proto = Object.getPrototypeOf(input);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('snapshot_exotic_object');
      if (Object.getOwnPropertySymbols(input).length) throw new TypeError('snapshot_symbol_key');
      output = Object.create(null);
      for (const key of Object.keys(input)) {
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('snapshot_accessor');
        output[key] = visit(descriptor.value, depth + 1);
      }
    }
    ancestors.delete(input);
    return Object.freeze(output);
  }

  return visit(value, 0);
}

module.exports = { snapshotJson };
