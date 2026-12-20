import { createHmac } from "node:crypto";

const FIELDS = Object.freeze([
  "schemaVersion",
  "pipelineVersion",
  "subjectId",
  "workId",
  "editionId",
  "progressRevision",
  "quarantineRegistryVersion",
  "sourceRegistryVersion",
  "authorizationPolicyVersion",
  "evidenceSnapshotVersion"
]);

const PREFIX = "hoid:answer-cache:v2:";

function readExactDataRecord(value, expectedFields) {
  if (value === null || typeof value !== "object") return null;

  try {
    if (Array.isArray(value)) return null;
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
          descriptor.enumerable !== true) return null;
      record[field] = descriptor.value;
    }
    return record;
  } catch {
    // Includes revoked proxies and hostile reflection traps.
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
        /[\u0000-\u001f\u007f]/u.test(value)) return null;
  }

  return record.schemaVersion === "2" ? record : null;
}

function validateSecret(secret) {
  return typeof secret === "string" && Buffer.byteLength(secret, "utf8") >= 32
    ? secret : null;
}

/**
 * Builds a deterministic cache key using a server-held secret.
 * The secret must come from a secret manager, never client/model input.
 */
export function createAnswerCacheKey(scope, secret) {
  const record = validateScope(scope);
  const key = validateSecret(secret);
  if (!record || !key) return null;

  const canonical = JSON.stringify(FIELDS.map(field => record[field]));
  const digest = createHmac("sha256", key).update(canonical, "utf8").digest("hex");
  return PREFIX + digest;
}

export function isAnswerCacheScopeCurrent(cachedScope, currentScope, secret) {
  const cachedKey = createAnswerCacheKey(cachedScope, secret);
  const currentKey = createAnswerCacheKey(currentScope, secret);
  return cachedKey !== null && currentKey !== null && cachedKey === currentKey;
}

export const ANSWER_CACHE_SCOPE_FIELDS = FIELDS;
