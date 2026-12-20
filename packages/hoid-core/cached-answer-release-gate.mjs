import {
  ANSWER_CACHE_SCOPE_FIELDS,
  isAnswerCacheScopeCurrent
} from "./answer-cache-scope.mjs";

const CHECK_FIELDS = Object.freeze([
  "sourceAuthorization", "evidenceIntegrity", "semanticSupport",
  "quarantineClear", "progressFresh", "payloadIntegrity"
]);
const ENVELOPE_FIELDS = Object.freeze([
  "answerId", "payloadDigest", "evidenceSnapshotVersion"
]);

function exactRecord(value, fields) {
  if (value === null || typeof value !== "object") return null;
  try {
    if (Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== fields.length ||
        keys.some(key => typeof key !== "string" || !fields.includes(key))) return null;
    const result = Object.create(null);
    for (const field of fields) {
      const descriptor = Object.getOwnPropertyDescriptor(value, field);
      if (!descriptor || !Object.hasOwn(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[field] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * A cache hit is only a candidate, never an authorization decision.
 * All checks must be freshly computed by trusted server-side components.
 * Returns a non-oracular decision and never returns cached content.
 */
export function evaluateCachedAnswerRelease(input) {
  const request = exactRecord(input, [
    "cachedScope", "currentScope", "secret", "envelope", "checks"
  ]);
  if (!request) return "cache_miss";

  const currentScope = exactRecord(request.currentScope, ANSWER_CACHE_SCOPE_FIELDS);
  const envelope = exactRecord(request.envelope, ENVELOPE_FIELDS);
  const checks = exactRecord(request.checks, CHECK_FIELDS);
  if (!currentScope || !envelope || !checks) return "cache_miss";

  if (typeof envelope.answerId !== "string" || envelope.answerId.length === 0 ||
      envelope.answerId.length > 256 ||
      typeof envelope.payloadDigest !== "string" ||
      !/^[a-f0-9]{64}$/u.test(envelope.payloadDigest) ||
      envelope.evidenceSnapshotVersion !== currentScope.evidenceSnapshotVersion) {
    return "cache_miss";
  }

  if (!isAnswerCacheScopeCurrent(
    request.cachedScope, currentScope, request.secret
  )) return "cache_miss";

  if (!CHECK_FIELDS.every(field => checks[field] === true)) return "cache_miss";
  return "release_candidate";
}

export const CACHED_ANSWER_RELEASE_CHECK_FIELDS = CHECK_FIELDS;
