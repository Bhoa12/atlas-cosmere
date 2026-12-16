/**
 * Reads one own enumerable data property from a JSON-decoded payload map.
 * Callers must decode bounded JSON before this boundary; Proxy objects are not
 * a sandboxable input format and must never cross the transport boundary.
 */
export function readEvidencePayload(payloadMap, evidenceId) {
  if (payloadMap === null || typeof payloadMap !== "object" || Array.isArray(payloadMap)) {
    return { ok: false };
  }

  const prototype = Object.getPrototypeOf(payloadMap);
  if (prototype !== Object.prototype && prototype !== null) return { ok: false };

  const descriptor = Object.getOwnPropertyDescriptor(payloadMap, evidenceId);
  if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
    return { ok: false };
  }

  return { ok: true, value: descriptor.value };
}
