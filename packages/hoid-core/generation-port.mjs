/**
 * Provider-neutral, non-streaming generation port for Hoid.
 *
 * The caller must pass only an already-authorized prompt bundle. This port
 * normalizes provider output; it is not a spoiler filter, evidence verifier,
 * or publication mechanism. Candidate text must remain private until the
 * claim/evidence gates and durable publication transaction succeed.
 */
function plainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readExactRecord(value, fields, code) {
  if (!plainRecord(value)) throw new TypeError(code);
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !fields.includes(key))) {
    throw new TypeError(code);
  }
  const result = Object.create(null);
  for (const key of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError(code);
    }
    result[key] = descriptor.value;
  }
  return result;
}

function validateRequest(input) {
  const request = readExactRecord(
    input,
    ["requestId", "inputDigest", "prompt", "responseFormat", "maxOutputTokens"],
    "invalid_generation_request"
  );
  for (const key of ["requestId", "inputDigest", "prompt", "responseFormat"]) {
    if (typeof request[key] !== "string" || request[key].trim().length === 0) {
      throw new TypeError("invalid_generation_request");
    }
  }
  if (!Number.isSafeInteger(request.maxOutputTokens) || request.maxOutputTokens < 1) {
    throw new TypeError("invalid_generation_request");
  }
  return Object.freeze(request);
}

function validateResponse(input) {
  const response = readExactRecord(
    input,
    ["text", "finishReason", "usage"],
    "invalid_generation_response"
  );
  if (typeof response.text !== "string" || response.text.trim().length === 0) {
    throw new TypeError("invalid_generation_response");
  }
  if (!["stop", "length", "content_filter"].includes(response.finishReason)) {
    throw new TypeError("invalid_generation_response");
  }
  const usage = readExactRecord(
    response.usage,
    ["inputTokens", "outputTokens"],
    "invalid_generation_response"
  );
  for (const key of ["inputTokens", "outputTokens"]) {
    if (!Number.isSafeInteger(usage[key]) || usage[key] < 0) {
      throw new TypeError("invalid_generation_response");
    }
  }
  return Object.freeze({
    text: response.text,
    finishReason: response.finishReason,
    usage: Object.freeze({ inputTokens: usage.inputTokens, outputTokens: usage.outputTokens })
  });
}

/**
 * Invoke a vendor adapter through the stable Hoid generation contract.
 * No streaming is exposed: callers cannot disclose partial text before gates.
 */
export async function generateCandidate({ port, request }) {
  if (port === null || typeof port !== "object" || typeof port.generate !== "function") {
    throw new TypeError("invalid_generation_port");
  }
  const safeRequest = validateRequest(request);
  let raw;
  try {
    raw = await port.generate(safeRequest);
  } catch {
    throw new Error("generation_provider_failed");
  }
  return validateResponse(raw);
}
