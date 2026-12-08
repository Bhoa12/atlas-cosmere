/**
 * Produce a detached, JSON-shaped snapshot from untrusted request data.
 * Only plain records, dense arrays, and JSON primitives are accepted.
 * Accessors, symbols, cycles, exotic prototypes, and non-finite numbers fail closed.
 */
export function snapshotRequest(value) {
  const seen = new WeakSet();

  function copy(input) {
    if (input === null || typeof input === "string" || typeof input === "boolean") return input;
    if (typeof input === "number") {
      if (!Number.isFinite(input)) throw new TypeError("non_finite_number");
      return input;
    }
    if (typeof input !== "object") throw new TypeError("unsupported_value");
    if (seen.has(input)) throw new TypeError("cyclic_value");
    seen.add(input);

    try {
      if (Array.isArray(input)) {
        if (Object.getPrototypeOf(input) !== Array.prototype) throw new TypeError("exotic_array");
        const keys = Reflect.ownKeys(input);
        if (keys.some((key) => typeof key === "symbol")) throw new TypeError("symbol_key");
        if (keys.some((key) => key !== "length" && !/^(0|[1-9]\\d*)$/.test(key))) {
          throw new TypeError("array_extra_property");
        }
        const out = [];
        for (let i = 0; i < input.length; i++) {
          const descriptor = Object.getOwnPropertyDescriptor(input, String(i));
          if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) {
            throw new TypeError("sparse_or_accessor_array");
          }
          out.push(copy(descriptor.value));
        }
        return out;
      }

      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null) throw new TypeError("exotic_record");
      const keys = Reflect.ownKeys(input);
      if (keys.some((key) => typeof key === "symbol")) throw new TypeError("symbol_key");
      const out = Object.create(null);
      for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) {
          throw new TypeError("accessor_or_hidden_property");
        }
        out[key] = copy(descriptor.value);
      }
      return out;
    } finally {
      seen.delete(input);
    }
  }

  return copy(value);
}
