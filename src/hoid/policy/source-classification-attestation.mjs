const LEVELS = new Set(["none", "minor", "moderate", "major", "unknown"]);
const SOURCE_KEYS = ["sourceId", "url", "contentSha256", "spoilerLevel", "scopes", "classifier", "policyVersion", "classifiedAt", "expiresAt"];
const CLASSIFIER_KEYS = ["kind", "id", "version"];
const SCOPE_KEYS = ["workId", "editionId", "manifestRevision", "maxUnitOrdinal"];
const MAX_SCOPES = 100;
const MAX_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function record(value, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== "string" || !keys.includes(key))) return false;
  return keys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.hasOwn(descriptor, "value");
  });
}

function dense(value, max) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > max) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => key !== "length" && (!/^(0|[1-9][0-9]*)$/.test(String(key)) || Number(key) >= value.length))) return false;
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return false;
  }
  return true;
}

function text(value, max = 256) {
  return typeof value === "string" && value.length > 0 && value.length <= max && value.trim() === value;
}

function safeHttpsUrl(value) {
  if (!text(value, 2048)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function canonicalInstant(value) {
  if (!text(value, 40)) return null;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return null;
  try {
    if (new Date(milliseconds).toISOString() !== value) return null;
  } catch {
    return null;
  }
  return milliseconds;
}

/**
 * Validates a spoiler classification against an immutable source snapshot.
 * This verifies the attestation envelope, not the truth of the classification.
 */
function verifySourceClassificationInternal(attestation, expected, now) {
  const deny = (reason) => Object.freeze({ valid: false, allowed: false, reason });
  if (!record(attestation, SOURCE_KEYS) ||
      !record(attestation.classifier, CLASSIFIER_KEYS) ||
      !record(expected, ["sourceId", "url", "contentSha256"]) ||
      !Number.isSafeInteger(now) || now < 0) return deny("invalid_contract");

  const { sourceId, url, contentSha256, spoilerLevel, scopes, classifier,
    policyVersion, classifiedAt, expiresAt } = attestation;
  if (!text(sourceId) || !safeHttpsUrl(url) || !text(contentSha256, 64) ||
      !/^[a-f0-9]{64}$/.test(contentSha256) || !LEVELS.has(spoilerLevel) ||
      !dense(scopes, MAX_SCOPES) || !text(policyVersion) ||
      !text(classifier.id) || !text(classifier.version) ||
      !["automated", "human"].includes(classifier.kind)) return deny("invalid_attestation");

  if (sourceId !== expected.sourceId || url !== expected.url ||
      contentSha256 !== expected.contentSha256) return deny("source_snapshot_mismatch");

  if (spoilerLevel === "none" && scopes.length !== 0) return deny("conflicting_scope");
  if (spoilerLevel !== "none" && scopes.length === 0) return deny("missing_spoiler_scope");

  const seen = new Set();
  const normalizedScopes = [];
  for (let index = 0; index < scopes.length; index += 1) {
    const scope = Object.getOwnPropertyDescriptor(scopes, String(index)).value;
    if (!record(scope, SCOPE_KEYS) || !text(scope.workId) ||
        !text(scope.editionId) || !text(scope.manifestRevision) ||
        !Number.isSafeInteger(scope.maxUnitOrdinal) || scope.maxUnitOrdinal < 0) {
      return deny("invalid_scope");
    }
    const identity = JSON.stringify([scope.workId, scope.editionId, scope.manifestRevision]);
    if (seen.has(identity)) return deny("invalid_scope");
    seen.add(identity);
    normalizedScopes.push(Object.freeze({
      workId: scope.workId,
      editionId: scope.editionId,
      manifestRevision: scope.manifestRevision,
      maxUnitOrdinal: scope.maxUnitOrdinal,
    }));
  }

  const issued = canonicalInstant(classifiedAt);
  const expires = canonicalInstant(expiresAt);
  if (issued === null || expires === null || expires <= issued ||
      expires - issued > MAX_TTL_MS) return deny("invalid_attestation_window");
  if (issued > now) return deny("attestation_from_future");
  if (now >= expires) return deny("attestation_expired");
  if (spoilerLevel === "unknown") return deny("classification_unknown");

  return Object.freeze({
    valid: true,
    allowed: spoilerLevel === "none",
    reason: spoilerLevel === "none" ? "verified_spoiler_free_snapshot" : "valid_scoped_classification",
    spoilerLevel,
    scopes: Object.freeze(normalizedScopes),
    classifier: Object.freeze({ kind: classifier.kind, id: classifier.id, version: classifier.version }),
    policyVersion,
    classifiedAt,
    expiresAt,
  });
}

/** Public boundary: hostile proxies and reflection traps must fail closed. */
export function verifySourceClassification(attestation, expected, now = Date.now()) {
  try {
    return verifySourceClassificationInternal(attestation, expected, now);
  } catch {
    return Object.freeze({ valid: false, allowed: false, reason: "invalid_contract" });
  }
}
