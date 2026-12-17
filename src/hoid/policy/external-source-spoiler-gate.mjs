const SOURCE_TYPES = new Set(["official", "publisher", "interview", "review", "community", "other"]);
const SPOILER_LEVELS = new Set(["none", "minor", "moderate", "major", "unknown"]);
const SOURCE_KEYS = ["sourceId", "sourceType", "url", "spoilerLevel", "scopes"];
const SCOPE_KEYS = ["workId", "maxUnitOrdinal"];
const PROGRESS_KEYS = ["workId", "unitOrdinal"];

function plainRecord(value, keys) {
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

function validOptions(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => key !== "allowScopedSpoilers")) return false;
  if (!Object.hasOwn(value, "allowScopedSpoilers")) return true;
  const descriptor = Object.getOwnPropertyDescriptor(value, "allowScopedSpoilers");
  return Boolean(descriptor && Object.hasOwn(descriptor, "value") &&
    typeof descriptor.value === "boolean");
}

function denseArray(value, max) {
  if (!Array.isArray(value) || value.length > max) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => key !== "length" && (!/^(0|[1-9]\d*)$/.test(String(key)) || Number(key) >= value.length))) return false;
  for (let i = 0; i < value.length; i += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return false;
  }
  return true;
}

function safeText(value, max = 256) {
  return typeof value === "string" && value.length > 0 && value.length <= max && value.trim() === value;
}

function safeUrl(value) {
  if (!safeText(value, 2048)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizeProgress(progress) {
  if (!denseArray(progress, 500)) return null;
  const result = new Map();
  for (const item of progress) {
    if (!plainRecord(item, PROGRESS_KEYS) || !safeText(item.workId) ||
        !Number.isSafeInteger(item.unitOrdinal) || item.unitOrdinal < 0 ||
        result.has(item.workId)) return null;
    result.set(item.workId, item.unitOrdinal);
  }
  return result;
}

/**
 * Fail-closed gate for external editorial/community sources.
 * Unknown or spoiler-bearing material is never admitted implicitly.
 */
export function evaluateExternalSource(source, progress, options = {}) {
  if (!plainRecord(source, SOURCE_KEYS) ||
      !safeText(source.sourceId) ||
      !SOURCE_TYPES.has(source.sourceType) ||
      !safeUrl(source.url) ||
      !SPOILER_LEVELS.has(source.spoilerLevel) ||
      !denseArray(source.scopes, 100)) {
    return Object.freeze({ allowed: false, reason: "invalid_source_contract" });
  }

  if (!validOptions(options)) {
    return Object.freeze({ allowed: false, reason: "invalid_options" });
  }

  const progressByWork = normalizeProgress(progress);
  if (!progressByWork) return Object.freeze({ allowed: false, reason: "invalid_progress" });

  if (source.spoilerLevel === "none") {
    if (source.scopes.length !== 0) {
      return Object.freeze({ allowed: false, reason: "scope_conflicts_with_no_spoilers" });
    }
    return Object.freeze({ allowed: true, reason: "explicitly_spoiler_free" });
  }

  if (source.spoilerLevel === "unknown") {
    return Object.freeze({ allowed: false, reason: "spoiler_level_unknown" });
  }

  if (options.allowScopedSpoilers !== true || source.scopes.length === 0) {
    return Object.freeze({ allowed: false, reason: "explicit_scoped_consent_required" });
  }

  const seen = new Set();
  for (const scope of source.scopes) {
    if (!plainRecord(scope, SCOPE_KEYS) || !safeText(scope.workId) ||
        !Number.isSafeInteger(scope.maxUnitOrdinal) || scope.maxUnitOrdinal < 0 ||
        seen.has(scope.workId)) {
      return Object.freeze({ allowed: false, reason: "invalid_source_scope" });
    }
    seen.add(scope.workId);
    const frontier = progressByWork.get(scope.workId);
    if (frontier === undefined || frontier < scope.maxUnitOrdinal) {
      return Object.freeze({ allowed: false, reason: "source_exceeds_reading_frontier" });
    }
  }

  return Object.freeze({ allowed: true, reason: "scoped_source_with_explicit_consent" });
}
