'use strict';

const { types } = require('node:util');

const DEFAULT_LIMITS = Object.freeze({ maxDepth: 12, maxNodes: 2000, maxStringLength: 20000 });

function failure(code) {
  return { ok: false, error: code };
}

/**
 * Copy untrusted JSON-like data without invoking getters or proxy traps.
 * Proxies are detected before reflection; only plain records and dense arrays
 * with enumerable data properties are accepted.
 */
function snapshotJson(input, limits = {}) {
  const maxDepth = limits.maxDepth ?? DEFAULT_LIMITS.maxDepth;
  const maxNodes = limits.maxNodes ?? DEFAULT_LIMITS.maxNodes;
  const maxStringLength = limits.maxStringLength ?? DEFAULT_LIMITS.maxStringLength;

  if (![maxDepth, maxNodes, maxStringLength].every(Number.isSafeInteger) ||
      maxDepth < 0 || maxNodes < 1 || maxStringLength < 0) {
    return failure('snapshot:invalid_limits');
  }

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
