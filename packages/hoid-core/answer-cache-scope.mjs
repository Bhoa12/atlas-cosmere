import { createHash } from "node:crypto";

const FIELDS = Object.freeze([
  "schemaVersion",
  "pipelineVersion",
  "subjectId",
  "workId",
  "editionId",
  "progressRevision",
  "quarantineRegistryVersion"
]);

const PREFIX = "hoid:answer-cache:v1:";

function readExactDataRecord(value, expectedFields) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const keys = Reflect.ownKeys(value);
    if (keys.length !== expectedFields.length ||
        keys.some(key => typeof key !== "string" || !expectedFields.includes(key))) {
      return null;
    }

    const record = Object.create(null);
    for (const field of expectedFields) {
      const descriptor = Object.getOwnPropertyDescriptor(value, field);
      if (!descriptor || !Object.hasOwn(descriptor, "value") ||
          descriptor.enumerable !== true) {
        return null;
      }
      record[field] = descriptor.value;
    }
    return record;
  } catch {
    // Reflection failures (including revoked proxies) are invalid input.
    return null;
  }
}

function validateScope(scope) {
  const record = readExactDataRecord(scope, FIELDS);
  if (!record) return null;

  for (const field of FIELDS) {
    const value = record[field];
    if (typeof value !== "string" || value.length === 0 ||
        value.length > 256 || value.trim() !== value ||
        /[\u0000-\u001f\u007f]/u.test(value)) {
      return null;
    }
  }

  if (record.schemaVersion !== "1") return null;
  return record;
}

/**
 * Builds a deterministic, opaque cache key from server-owned safety scope.
 * Callers must never construct this scope from model output or client fields.
 */
export function createAnswerCacheKey(scope) {
  const record = validateScope(scope);
  if (!record) return null;

  const canonical = JSON.stringify(FIELDS.map(field => record[field]));
  const digest = createHash("sha256").update(canonical, "utf8").digest("hex");
  return PREFIX + digest;
}

/**
 * Cache reuse is permitted only when every trusted scope dimension matches.
 * Invalid or incomplete scopes never match.
 */
export function isAnswerCacheScopeCurrent(cachedScope, currentScope) {
  const cachedKey = createAnswerCacheKey(cachedScope);
  const currentKey = createAnswerCacheKey(currentScope);
  return cachedKey !== null && currentKey !== null && cachedKey === currentKey;
}

export const ANSWER_CACHE_SCOPE_FIELDS = FIELDS;
