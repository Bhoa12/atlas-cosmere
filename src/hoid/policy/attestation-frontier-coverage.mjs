const MAX_ITEMS = 100;
const RESULT_KEYS = ["valid", "allowed", "spoilerLevel", "scopes"];
const FRONTIER_KEYS = ["workId", "editionId", "manifestRevision", "maxUnitOrdinal"];

function exactDataRecord(value, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const own = Reflect.ownKeys(value);
  if (own.length !== keys.length || own.some((key) => typeof key !== "string" || !keys.includes(key))) return false;
  return keys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.hasOwn(descriptor, "value");
  });
}

function allowlistedDataRecord(value, required, allowed) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== "string" || !allowed.includes(key))) return false;
  return required.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.hasOwn(descriptor, "value");
  });
}

function denseDataArray(value) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_ITEMS) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => key !== "length" &&
      (!/^(0|[1-9][0-9]*)$/.test(String(key)) || Number(key) >= value.length))) return false;
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return false;
  }
  return true;
}

function nonEmpty(value) {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}

/**
 * Checks that every spoiler scope is covered by the reader's trusted frontier
 * for the exact work, edition and immutable manifest revision.
 * This function does not grant spoiler consent or authorize publication.
 */
function checkAttestationFrontierCoverageInternal(verification, frontiers) {
  const deny = (reason) => Object.freeze({ valid: false, covered: false, reason, matchedScopes: Object.freeze([]) });
  if (!allowlistedDataRecord(verification, RESULT_KEYS,
      [...RESULT_KEYS, "reason", "classifier", "policyVersion", "classifiedAt", "expiresAt"]) || verification.valid !== true ||
      !["none", "minor", "moderate", "major"].includes(verification.spoilerLevel) ||
      !denseDataArray(verification.scopes) || !denseDataArray(frontiers)) return deny("invalid_contract");

  const available = new Map();
  for (let index = 0; index < frontiers.length; index += 1) {
    const item = Object.getOwnPropertyDescriptor(frontiers, String(index)).value;
    if (!exactDataRecord(item, FRONTIER_KEYS) || !nonEmpty(item.workId) ||
        !nonEmpty(item.editionId) || !nonEmpty(item.manifestRevision) ||
        !Number.isSafeInteger(item.maxUnitOrdinal) || item.maxUnitOrdinal < 0) return deny("invalid_frontier");
    const key = JSON.stringify([item.workId, item.editionId, item.manifestRevision]);
    if (available.has(key)) return deny("duplicate_frontier");
    available.set(key, item.maxUnitOrdinal);
  }

  const seen = new Set();
  const matched = [];
  for (let index = 0; index < verification.scopes.length; index += 1) {
    const scope = Object.getOwnPropertyDescriptor(verification.scopes, String(index)).value;
    if (!exactDataRecord(scope, FRONTIER_KEYS) || !nonEmpty(scope.workId) ||
        !nonEmpty(scope.editionId) || !nonEmpty(scope.manifestRevision) ||
        !Number.isSafeInteger(scope.maxUnitOrdinal) || scope.maxUnitOrdinal < 0) return deny("invalid_scope");
    const key = JSON.stringify([scope.workId, scope.editionId, scope.manifestRevision]);
    if (seen.has(key)) return deny("duplicate_scope");
    seen.add(key);
    const readerLimit = available.get(key);
    if (readerLimit === undefined) return deny("frontier_missing");
    if (scope.maxUnitOrdinal > readerLimit) return deny("frontier_exceeded");
    matched.push(Object.freeze({ workId: scope.workId, editionId: scope.editionId,
      manifestRevision: scope.manifestRevision, maxUnitOrdinal: scope.maxUnitOrdinal }));
  }

  return Object.freeze({ valid: true, covered: true, reason: "all_scopes_within_exact_reader_frontiers",
    matchedScopes: Object.freeze(matched), consentRequired: verification.spoilerLevel !== "none" });
}

export function checkAttestationFrontierCoverage(verification, frontiers) {
  try {
    return checkAttestationFrontierCoverageInternal(verification, frontiers);
  } catch {
    return Object.freeze({ valid: false, covered: false, reason: "invalid_contract", matchedScopes: Object.freeze([]) });
  }
}
