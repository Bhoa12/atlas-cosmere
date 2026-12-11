'use strict';

const { types } = require('node:util');

const DEFAULT_LIMITS = Object.freeze({
  maxDepth: 24,
  maxNodes: 10000,
  maxStringLength: 20000
});

function normalizeLimits(untrustedLimits) {
  if (untrustedLimits === undefined) return DEFAULT_LIMITS;
  if (untrustedLimits === null || typeof untrustedLimits !== 'object' ||
      types.isProxy(untrustedLimits)) {
    throw new TypeError('snapshot_invalid_limits');
  }
  const prototype = Object.getPrototypeOf(untrustedLimits);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('snapshot_invalid_limits');
  }
  const allowed = new Set(Object.keys(DEFAULT_LIMITS));
  const result = { ...DEFAULT_LIMITS };
  for (const key of Reflect.ownKeys(untrustedLimits)) {
    if (typeof key !== 'string' || !allowed.has(key)) {
      throw new TypeError('snapshot_invalid_limit_key');
    }
    const descriptor = Object.getOwnPropertyDescriptor(untrustedLimits, key);
    if (!descriptor || !descriptor.enumerable ||
        !Object.prototype.hasOwnProperty.call(descriptor, 'value') ||
        !Number.isSafeInteger(descriptor.value) || descriptor.value < 1) {
      throw new TypeError('snapshot_invalid_limit_value');
    }
    result[key] = descriptor.value;
  }
  return result;
}

function snapshotJson(value, untrustedLimits) {
  const limits = normalizeLimits(untrustedLimits);
  const seen = new Set();
  let nodes = 0;

  function visit(item, depth) {
    if (++nodes > limits.maxNodes || depth > limits.maxDepth) {
      throw new TypeError('snapshot_limit_exceeded');
    }
    if (item === null || typeof item === 'boolean') return item;
    if (typeof item === 'string') {
      if (item.length > limits.maxStringLength) {
        throw new TypeError('snapshot_string_too_long');
      }
      return item;
    }
    if (typeof item === 'number' && Number.isFinite(item)) return item;
    if (typeof item !== 'object' || types.isProxy(item) || seen.has(item)) {
      throw new TypeError('snapshot_non_json_value');
    }

    seen.add(item);
    let output;
    if (Array.isArray(item)) {
      if (Object.getPrototypeOf(item) !== Array.prototype ||
          Object.getOwnPropertySymbols(item).length !== 0) {
        throw new TypeError('snapshot_invalid_array');
      }
      const ownKeys = Reflect.ownKeys(item);
      if (ownKeys.length !== item.length + 1 || !ownKeys.includes('length')) {
        throw new TypeError('snapshot_sparse_or_extended_array');
      }
      output = [];
      for (let index = 0; index < item.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
        if (!descriptor || !descriptor.enumerable ||
            !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
          throw new TypeError('snapshot_accessor_or_hidden_property');
        }
        output.push(visit(descriptor.value, depth + 1));
      }
    } else {
      const prototype = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError('snapshot_invalid_prototype');
      }
      if (Object.getOwnPropertySymbols(item).length !== 0) {
        throw new TypeError('snapshot_symbol_rejected');
      }
      output = Object.create(null);
      for (const key of Reflect.ownKeys(item).sort()) {
        if (typeof key !== 'string') throw new TypeError('snapshot_symbol_rejected');
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !descriptor.enumerable ||
            !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
          throw new TypeError('snapshot_accessor_or_hidden_property');
        }
        output[key] = visit(descriptor.value, depth + 1);
      }
    }
    seen.delete(item);
    return Object.freeze(output);
  }

  return visit(value, 0);
}

module.exports = { snapshotJson };
