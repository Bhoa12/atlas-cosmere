'use strict';

const { types } = require('node:util');

function snapshotJson(input, limits = {}) {
  const maxDepth = limits.maxDepth ?? 24;
  const maxNodes = limits.maxNodes ?? 10000;
  const maxStringLength = limits.maxStringLength ?? 100000;
  if (!Number.isSafeInteger(maxDepth) || maxDepth < 0 ||
      !Number.isSafeInteger(maxNodes) || maxNodes < 1 ||
      !Number.isSafeInteger(maxStringLength) || maxStringLength < 0) {
    throw new TypeError('Invalid snapshot limits');
  }

  let nodes = 0;
  const ancestors = new WeakSet();

  function visit(value, depth) {
    nodes += 1;
    if (nodes > maxNodes || depth > maxDepth) throw new TypeError('Snapshot limit exceeded');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      if (value.length > maxStringLength) throw new TypeError('String limit exceeded');
      return value;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new TypeError('Non-finite number');
      return value;
    }
    if (typeof value !== 'object') throw new TypeError('Non-JSON value');
    if (types.isProxy(value)) throw new TypeError('Proxy values are not accepted');
    if (ancestors.has(value)) throw new TypeError('Circular reference');
    ancestors.add(value);

    let result;
    if (Array.isArray(value)) {
      const descriptors = Object.getOwnPropertyDescriptors(value);
      for (const key of Reflect.ownKeys(descriptors)) {
        if (key !== 'length' && (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key))) {
          throw new TypeError('Unexpected array property');
        }
      }
      result = [];
      for (let i = 0; i < value.length; i += 1) {
        const descriptor = descriptors[String(i)];
        if (!descriptor || !Object.hasOwn(descriptor, 'value') ||
            descriptor.get || descriptor.set || !descriptor.enumerable) {
          throw new TypeError('Sparse or accessor array');
        }
        result.push(visit(descriptor.value, depth + 1));
      }
    } else {
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError('Custom object prototype');
      }
      const descriptors = Object.getOwnPropertyDescriptors(value);
      result = Object.create(null);
      for (const key of Reflect.ownKeys(descriptors)) {
        if (typeof key !== 'string') throw new TypeError('Symbol property');
        const descriptor = descriptors[key];
        if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value') ||
            descriptor.get || descriptor.set) {
          throw new TypeError('Hidden or accessor property');
        }
        result[key] = visit(descriptor.value, depth + 1);
      }
    }
    ancestors.delete(value);
    return Object.freeze(result);
  }

  return visit(input, 0);
}

module.exports = { snapshotJson };
