'use strict';

// Detach provider-bound data from trusted authorization state.
// Accept only bounded JSON data; reject accessors, cycles and exotic objects.
function snapshotJson(value, limits = {}) {
  const maxDepth = limits.maxDepth ?? 24;
  const maxNodes = limits.maxNodes ?? 20000;
  const seen = new WeakSet();
  let nodes = 0;
  function copy(input, depth) {
    if (++nodes > maxNodes || depth > maxDepth) throw new TypeError('snapshot_limit');
    if (input === null || typeof input === 'string' || typeof input === 'boolean') return input;
    if (typeof input === 'number' && Number.isFinite(input)) return input;
    if (typeof input !== 'object') throw new TypeError('non_json_value');
    if (seen.has(input)) throw new TypeError('cyclic_value');
    seen.add(input);
    let output;
    if (Array.isArray(input)) {
      const descriptors = Object.getOwnPropertyDescriptors(input);
      if (Reflect.ownKeys(input).some(k => k !== 'length' && (!/^\\d+$/.test(String(k)) || Number(k) >= input.length))) {
        throw new TypeError('array_extra_property');
      }
      output = [];
      for (let i = 0; i < input.length; i++) {
        const d = descriptors[String(i)];
        if (!d || !Object.hasOwn(d, 'value')) throw new TypeError('sparse_or_accessor');
        output.push(copy(d.value, depth + 1));
      }
    } else {
      const proto = Object.getPrototypeOf(input);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('exotic_object');
      const descriptors = Object.getOwnPropertyDescriptors(input);
      if (Reflect.ownKeys(descriptors).some(k => typeof k !== 'string')) throw new TypeError('symbol_key');
      output = Object.create(null);
      for (const key of Object.keys(descriptors)) {
        const d = descriptors[key];
        if (!d.enumerable || !Object.hasOwn(d, 'value')) throw new TypeError('accessor_or_hidden_property');
        output[key] = copy(d.value, depth + 1);
      }
    }
    seen.delete(input);
    return Object.freeze(output);
  }
  return copy(value, 0);
}

module.exports = { snapshotJson };
