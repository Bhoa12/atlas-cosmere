'use strict';

const { types } = require('node:util');

const DEFAULT_LIMITS = Object.freeze({ maxDepth: 12, maxNodes: 2000, maxStringLength: 20000 });
const LIMIT_KEYS = new Set(Object.keys(DEFAULT_LIMITS));

function failure(code) {
  return { ok: false, error: code };
}

function readLimits(input) {
  if (input === undefined) return { ok: true, value: DEFAULT_LIMITS };
  if (input === null || typeof input !== 'object' || types.isProxy(input)) {
    return failure('snapshot:invalid_limits');
  }
  try {
    const proto = Object.getPrototypeOf(input);
    if (proto !== Object.prototype && proto !== null) return failure('snapshot:invalid_limits');
    const keys = Reflect.ownKeys(input);
    if (keys.some((key) => typeof key !== 'string' || !LIMIT_KEYS.has(key))) {
      return failure('snapshot:invalid_limits');
    }
    const value = { ...DEFAULT_LIMITS };
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
        return failure('snapshot:invalid_limits');
      }
      value[key] = descriptor.value;
    }
    if (![value.maxDepth, value.maxNodes, value.maxStringLength].every(Number.isSafeInteger) ||
        value.maxDepth < 0 || value.maxNodes < 1 || value.maxStringLength < 0) {
      return failure('snapshot:invalid_limits');
    }
    return { ok: true, value };
  } catch {
    return failure('snapshot:invalid_limits');
  }
}

/**
 * Copy untrusted JSON-like data without invoking getters or proxy traps.
 * Proxies are detected before reflection; only plain records and dense arrays
 * with enumerable data properties are accepted.
 */
function snapshotJson(input, limits) {
  const checkedLimits = readLimits(limits);
  if (!checkedLimits.ok) return checkedLimits;
  const { maxDepth, maxNodes, maxStringLength } = checkedLimits.value;
  const seen = new WeakSet();
  let nodes = 0;

  function visit(value, depth) {
    if (depth > maxDepth) throw new Error('snapshot:depth_limit');
    nodes += 1;
    if (nodes > maxNodes) throw new Error('snapshot:node_limit');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      if (value.length > maxStringLength) throw new Error('snapshot:string_limit');
      return value;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new Error('snapshot:non_finite_number');
      return value;
    }
    if (typeof value !== 'object') throw new Error('snapshot:non_json_value');
    if (types.isProxy(value)) throw new Error('snapshot:proxy_rejected');
    if (seen.has(value)) throw new Error('snapshot:circular_reference');
    seen.add(value);

    const isArray = Array.isArray(value);
    const proto = Object.getPrototypeOf(value);
    if (isArray ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) {
      throw new Error('snapshot:prototype_rejected');
    }
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string')) throw new Error('snapshot:symbol_key');
    const output = isArray ? [] : Object.create(null);

    if (isArray) {
      if (keys.length !== value.length + 1 || !keys.includes('length')) {
        throw new Error('snapshot:sparse_or_extended_array');
      }
      for (let index = 0; index < value.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
          throw new Error('snapshot:accessor_or_hidden_property');
        }
        output.push(visit(descriptor.value, depth + 1));
      }
    } else {
      for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
          throw new Error('snapshot:accessor_or_hidden_property');
        }
        output[key] = visit(descriptor.value, depth + 1);
      }
    }
    seen.delete(value);
    return Object.freeze(output);
  }

  try {
    return { ok: true, value: visit(input, 0) };
  } catch (error) {
    const code = typeof error?.message === 'string' && error.message.startsWith('snapshot:')
      ? error.message
      : 'snapshot:inspection_failed';
    return failure(code);
  }
}

module.exports = { snapshotJson, DEFAULT_LIMITS };
