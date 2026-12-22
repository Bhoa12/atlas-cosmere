import { resolveAdmittedEvidenceHandles } from "./admitted-evidence-handle-retrieval.mjs";

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isPlainRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function snapshotRecord(value, allowedKeys) {
  if (!isPlainRecord(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))) return null;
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

function snapshotHandles(value) {
  if (!Array.isArray(value)) return null;
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype) return null;
    const length = Object.getOwnPropertyDescriptor(value, "length")?.value;
    if (!Number.isSafeInteger(length) || Reflect.ownKeys(value).length !== length + 1) return null;
    const result = [];
    for (let i = 0; i < length; i += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !hasOwn(descriptor, "value") || typeof descriptor.value !== "string" ||
          !/^[a-z0-9][a-z0-9._-]{1,127}$/.test(descriptor.value)) return null;
      result.push(descriptor.value);
    }
    return new Set(result).size === result.length ? result : null;
  } catch {
    return null;
  }
}

const REQUEST_KEYS = [
  "requiredSourceIds", "requestedSourceIds", "registry", "evidenceIndex", "grant",
  "currentPolicyVersion", "store", "expectedIndexRevision",
];

/**
 * Resolve authorized opaque evidence handles through a provider-neutral store.
 * The store persists identifiers and provenance metadata only, never book text.
 *
 * Trusted composition-root contract:
 *   store.readSourceHandles({ sourceId, editionId, expectedRevision })
 *     -> Promise<{ revision: string, handles: string[] }>
 */
export async function retrieveAuthorizedEvidenceHandles(rawRequest) {
  const request = snapshotRecord(rawRequest, REQUEST_KEYS);
  if (!request || !isPlainRecord(request.store)) {
    return Object.freeze({ allowed: false, reason: "invalid_request" });
  }
  const storePort = snapshotRecord(request.store, ["readSourceHandles"]);
  if (!storePort || typeof storePort.readSourceHandles !== "function" ||
      typeof request.expectedIndexRevision !== "string" || !request.expectedIndexRevision.trim()) {
    return Object.freeze({ allowed: false, reason: "invalid_store_contract" });
  }

  const grant = snapshotRecord(request.grant, ["readerId", "workId", "editionId", "maxReadingUnit", "policyVersion"]);
  if (!grant) return Object.freeze({ allowed: false, reason: "invalid_grant" });

  const authorization = resolveAdmittedEvidenceHandles({
    requiredSourceIds: request.requiredSourceIds,
    requestedSourceIds: request.requestedSourceIds,
    registry: request.registry,
    evidenceIndex: request.evidenceIndex,
    grant,
    currentPolicyVersion: request.currentPolicyVersion,
  });
  if (!authorization.allowed) return authorization;

  const results = [];
  const seen = new Set();
  try {
    for (const sourceId of authorization.sourceIds) {
      const stored = await storePort.readSourceHandles({
        sourceId,
        editionId: grant.editionId,
        expectedRevision: request.expectedIndexRevision,
      });
      const snapshot = snapshotRecord(stored, ["revision", "handles"]);
      if (!snapshot || snapshot.revision !== request.expectedIndexRevision) {
        return Object.freeze({ allowed: false, reason: "evidence_index_revision_mismatch" });
      }
      const handles = snapshotHandles(snapshot.handles);
      if (!handles || handles.length === 0) {
        return Object.freeze({ allowed: false, reason: "invalid_persisted_evidence_handles" });
      }
      for (const handle of handles) {
        if (seen.has(handle)) return Object.freeze({ allowed: false, reason: "duplicate_persisted_evidence_handle" });
        seen.add(handle);
        results.push(handle);
      }
    }
  } catch {
    return Object.freeze({ allowed: false, reason: "evidence_store_unavailable" });
  }

  return Object.freeze({
    allowed: true,
    reason: null,
    evidenceIds: Object.freeze(results),
    sourceIds: authorization.sourceIds,
    lineageIds: authorization.lineageIds,
    indexRevision: request.expectedIndexRevision,
  });
}
