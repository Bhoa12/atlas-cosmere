import { authorizeSourceForEvidence } from "./source-admission-policy.mjs";

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function snapshotRecord(value, keys) {
  if (!isRecord(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length || ownKeys.some(key => typeof key !== "string" || !keys.includes(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function snapshotStringArray(value) {
  if (!Array.isArray(value)) return null;
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !hasOwn(lengthDescriptor, "value") || !Number.isSafeInteger(lengthDescriptor.value)) return null;
    const length = lengthDescriptor.value;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || !keys.includes("length")) return null;
    const result = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !hasOwn(descriptor, "value") || !descriptor.enumerable ||
          typeof descriptor.value !== "string" || !descriptor.value.trim()) return null;
      result.push(descriptor.value);
    }
    if (new Set(result).size !== result.length) return null;
    return result;
  } catch {
    return null;
  }
}

function nativeMapGet(map, key) {
  try {
    return Map.prototype.get.call(map, key);
  } catch {
    return undefined;
  }
}
function isNativeMap(value) {
  try {
    Map.prototype.has.call(value, "__hoid_probe__");
    return true;
  } catch {
    return false;
  }
}

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9._-]{1,127}$/;
const REQUEST_KEYS = [
  "requiredSourceIds", "requestedSourceIds", "registry", "evidenceIndex", "grant", "currentPolicyVersion",
];

/**
 * Resolve opaque evidence handles only after every required source has passed
 * the source-admission policy for the reader, work, exact edition and progress.
 *
 * The function never reads or returns source text. Both Maps and all records
 * must come from the trusted server composition root. This is not a sandbox
 * for attacker-controlled Proxies.
 */
export function resolveAdmittedEvidenceHandles(rawRequest) {
  const request = snapshotRecord(rawRequest, REQUEST_KEYS);
  if (!request) return Object.freeze({ allowed: false, reason: "invalid_request" });

  const requiredSourceIds = snapshotStringArray(request.requiredSourceIds);
  const requestedSourceIds = snapshotStringArray(request.requestedSourceIds);
  if (!requiredSourceIds || requiredSourceIds.length === 0 ||
      !requestedSourceIds || requestedSourceIds.length === 0) {
    return Object.freeze({ allowed: false, reason: "invalid_source_selection" });
  }
  if (requiredSourceIds.length !== requestedSourceIds.length ||
      requiredSourceIds.some(id => !requestedSourceIds.includes(id))) {
    return Object.freeze({ allowed: false, reason: "incomplete_required_source_set" });
  }
  if (!isNativeMap(request.registry) || !isNativeMap(request.evidenceIndex)) {
    return Object.freeze({ allowed: false, reason: "invalid_trusted_index" });
  }

  const handles = [];
  const lineage = [];
  const seenHandles = new Set();
  for (const sourceId of requiredSourceIds) {
    const authorization = authorizeSourceForEvidence({
      sourceId,
      registry: request.registry,
      grant: request.grant,
      currentPolicyVersion: request.currentPolicyVersion,
    });
    if (!authorization.allowed) {
      return Object.freeze({ allowed: false, reason: authorization.reason });
    }
    const rawHandles = nativeMapGet(request.evidenceIndex, sourceId);
    const sourceHandles = snapshotStringArray(rawHandles);
    if (!sourceHandles || sourceHandles.length === 0 ||
        sourceHandles.some(handle => !HANDLE_PATTERN.test(handle))) {
      return Object.freeze({ allowed: false, reason: "missing_or_invalid_evidence_handles" });
    }
    for (const handle of sourceHandles) {
      if (seenHandles.has(handle)) {
        return Object.freeze({ allowed: false, reason: "duplicate_evidence_handle" });
      }
      seenHandles.add(handle);
      handles.push(handle);
    }
    for (const ancestorId of authorization.lineage) {
      if (!lineage.includes(ancestorId)) lineage.push(ancestorId);
    }
  }

  return Object.freeze({
    allowed: true,
    reason: null,
    evidenceIds: Object.freeze(handles),
    sourceIds: Object.freeze([...requiredSourceIds]),
    lineageIds: Object.freeze(lineage),
  });
}
