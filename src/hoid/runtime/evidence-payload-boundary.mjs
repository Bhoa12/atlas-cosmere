/**
 * Reads one own enumerable data property from a bounded-JSON payload map.
 * Each value is normalized to a detached opaque-handle record; nested objects,
 * executable properties, and arbitrary payload shapes are rejected.
 * Proxy objects must never cross the transport boundary.
 */
export function readEvidencePayload(payloadMap, evidenceId) {
  if (payloadMap === null || typeof payloadMap !== "object" || Array.isArray(payloadMap)) {
    return { ok: false };
  }

  try {
    const prototype = Object.getPrototypeOf(payloadMap);
    if (prototype !== Object.prototype && prototype !== null) return { ok: false };

    const descriptor = Object.getOwnPropertyDescriptor(payloadMap, evidenceId);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      return { ok: false };
    }

    const value = descriptor.value;
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false };
    }
    const valuePrototype = Object.getPrototypeOf(value);
    if (valuePrototype !== Object.prototype && valuePrototype !== null) return { ok: false };

    const keys = Reflect.ownKeys(value);
    if (keys.length !== 1 || keys[0] !== "opaqueHandle") return { ok: false };
    const handleDescriptor = Object.getOwnPropertyDescriptor(value, "opaqueHandle");
    if (!handleDescriptor || !handleDescriptor.enumerable ||
        !Object.hasOwn(handleDescriptor, "value") ||
        typeof handleDescriptor.value !== "string" ||
        handleDescriptor.value.length < 1 || handleDescriptor.value.length > 512) {
      return { ok: false };
    }

    const detached = Object.create(null);
    detached.opaqueHandle = handleDescriptor.value;
    return { ok: true, value: Object.freeze(detached) };
  } catch {
    return { ok: false };
  }
}
