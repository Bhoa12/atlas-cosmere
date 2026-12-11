'use strict';

function snapshotJson(value, limits = {}) {
  const maxDepth = limits.maxDepth ?? 24;
  const maxNodes = limits.maxNodes ?? 10000;
  const maxStringLength = limits.maxStringLength ?? 20000;
  const seen = new Set();
  let nodes = 0;

  function visit(item, depth) {
    if (++nodes > maxNodes || depth > maxDepth) throw new TypeError('snapshot_limit_exceeded');
    if (item === null || typeof item === 'boolean') return item;
    if (typeof item === 'string') {
      if (item.length > maxStringLength) throw new TypeError('snapshot_string_too_long');
      return item;
    }
    if (typeof item === 'number' && Number.isFinite(item)) return item;
    if (typeof item !== 'object' || seen.has(item)) throw new TypeError('snapshot_non_json_value');
    seen.add(item);
    let output;
    if (Array.isArray(item)) {
      if (Object.getPrototypeOf(item) !== Array.prototype || Object.getOwnPropertySymbols(item).length) {
        throw new TypeError('snapshot_invalid_array');
      }
      const keys = Object.keys(item);
      if (keys.length !== item.length || keys.some((key, index) => key !== String(index))) {
        throw new TypeError('snapshot_sparse_or_extended_array');
      }
      output = item.map((_, index) => {
        const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
          throw new TypeError('snapshot_accessor_rejected');
        }
        return visit(descriptor.value, depth + 1);
      });
    } else {
      const proto = Object.getPrototypeOf(item);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('snapshot_invalid_prototype');
      if (Object.getOwnPropertySymbols(item).length) throw new TypeError('snapshot_symbol_rejected');
      output = Object.create(null);
      for (const key of Object.keys(item).sort()) {
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value') ||
            descriptor.get || descriptor.set) throw new TypeError('snapshot_accessor_rejected');
        output[key] = visit(descriptor.value, depth + 1);
      }
    }
    seen.delete(item);
    return Object.freeze(output);
  }
  return visit(value, 0);
}

module.exports = { snapshotJson };
