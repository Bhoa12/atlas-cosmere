const DEFAULT_MAX_BYTES = 64 * 1024;
const MAX_ALLOWED_BYTES = 1024 * 1024;
const MAX_JSON_DEPTH = 64;

const failure = (code) => Object.freeze({ ok: false, code });

function freezeJson(value, depth = 0) {
  if (depth > MAX_JSON_DEPTH) return false;
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) {
      if (!freezeJson(child, depth + 1)) return false;
    }
    Object.freeze(value);
  }
  return true;
}

/**
 * Decode untrusted provider output at the transport boundary.
 * Only bounded JSON text is accepted; never pass SDK objects, proxies,
 * class instances, or provider-owned objects to downstream validators.
 */
export function parseProviderJson(input, maxBytes = DEFAULT_MAX_BYTES) {
  if (typeof input !== "string" ||
      !Number.isSafeInteger(maxBytes) ||
      maxBytes < 1 || maxBytes > MAX_ALLOWED_BYTES) {
    return failure("INVALID_INPUT");
  }

  let byteLength;
  try {
    byteLength = new TextEncoder().encode(input).byteLength;
  } catch {
    return failure("INVALID_INPUT");
  }
  if (byteLength === 0) return failure("EMPTY_INPUT");
  if (byteLength > maxBytes) return failure("RESPONSE_TOO_LARGE");

  let parsed;
  try {
    parsed = JSON.parse(input);
  } catch {
    return failure("INVALID_JSON");
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return failure("INVALID_ROOT");
  }

  // JSON.parse creates inert data properties; bounded iterative depth prevents
  // attacker-controlled nesting from exhausting the JavaScript call stack.
  if (!freezeJson(parsed)) return failure("JSON_TOO_DEEP");
  return Object.freeze({ ok: true, value: parsed, byteLength });
}
