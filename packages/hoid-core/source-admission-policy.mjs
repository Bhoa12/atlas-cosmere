/**
 * Provider-neutral source admission and quarantine policy.
 * Metadata only. Inputs must originate at the trusted server composition root.
 * Descriptor inspection is defense in depth, not a sandbox for arbitrary Proxies.
 */
export const SOURCE_STATES = Object.freeze([
  "declared", "quarantined", "metadata_only", "review_required", "approved", "rejected",
]);
export const SPOILER_SCOPES = Object.freeze(["none", "work_specific", "cross_work", "unknown"]);
export const SPOILER_LEVELS = Object.freeze(["metadata_only", "minor", "major", "full", "unknown"]);
export const SOURCE_KINDS = Object.freeze([
  "private_edition", "publisher_metadata", "author_event", "interview", "community_reference", "other",
]);

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const ownDataRecord = (value, allowedKeys) => {
  if (!isObject(value)) throw new TypeError("record_not_object");
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new TypeError("unexpected_record_prototype");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))) {
    throw new TypeError("unexpected_record_key");
  }
  const snapshot = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("accessor_or_non_enumerable_record_field");
    }
    snapshot[key] = descriptor.value;
  }
  return snapshot;
};
const stringArray = value => {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  if (!lengthDescriptor || !Number.isSafeInteger(lengthDescriptor.value)) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)))) return false;
  for (let i = 0; i < lengthDescriptor.value; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !hasOwn(descriptor, "value") || typeof descriptor.value !== "string" || !descriptor.value.trim()) return false;
  }
  return true;
};
const SOURCE_KEYS = [
  "source_id", "source_kind", "work_ids", "edition_ids", "spoiler_scope", "spoiler_level",
  "admission_state", "lineage_ids", "policy_version", "max_reading_unit",
];
const GRANT_KEYS = ["readerId", "workId", "editionId", "maxReadingUnit", "policyVersion"];
const REQUEST_KEYS = ["sourceId", "registry", "grant", "currentPolicyVersion"];

function snapshotSource(record) {
  const value = ownDataRecord(record, SOURCE_KEYS);
  if (!stringArray(value.work_ids) || !stringArray(value.edition_ids) || !stringArray(value.lineage_ids) || value.edition_ids.length === 0) throw new TypeError("invalid_source_arrays");
  return Object.freeze({
    source_id: value.source_id,
    source_kind: value.source_kind,
    work_ids: Object.freeze(Array.from(value.work_ids)),
    edition_ids: Object.freeze(Array.from(value.edition_ids)),
    spoiler_scope: value.spoiler_scope,
    spoiler_level: value.spoiler_level,
    admission_state: value.admission_state,
    lineage_ids: Object.freeze(Array.from(value.lineage_ids)),
    policy_version: value.policy_version,
    max_reading_unit: value.max_reading_unit,
  });
}
function snapshotGrant(grant) {
  return ownDataRecord(grant, GRANT_KEYS);
}
function registryGet(registry, id) {
  try {
    return Map.prototype.get.call(registry, id);
  } catch {
    return undefined;
  }
}
function registryIsMap(registry) {
  try {
    Map.prototype.has.call(registry, "__hoid_registry_probe__");
    return true;
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  try {
    const value = snapshotSource(record);
    if (typeof value.source_id !== "string" || !value.source_id.trim()) return { valid: false, reason: "invalid_source_id" };
    if (!SOURCE_KINDS.includes(value.source_kind)) return { valid: false, reason: "invalid_source_kind" };
    if (!SOURCE_STATES.includes(value.admission_state)) return { valid: false, reason: "invalid_admission_state" };
    if (!SPOILER_SCOPES.includes(value.spoiler_scope)) return { valid: false, reason: "invalid_spoiler_scope" };
    if (!SPOILER_LEVELS.includes(value.spoiler_level)) return { valid: false, reason: "invalid_spoiler_level" };
    if (typeof value.policy_version !== "string" || !value.policy_version.trim()) return { valid: false, reason: "invalid_policy_version" };
    if (value.spoiler_scope === "unknown" || value.spoiler_level === "unknown") {
      return { valid: false, reason: "unknown_spoiler_classification" };
    }
    if (!Number.isSafeInteger(value.max_reading_unit) || value.max_reading_unit < 0) {
      return { valid: false, reason: "invalid_reading_boundary" };
    }
    return { valid: true, reason: null };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : "invalid_source_record" };
  }
}

/** Resolve a source and all ancestors; every malformed or non-approved node denies access. */
export function resolveSourceLineage(sourceId, registry) {
  if (!registryIsMap(registry) || typeof sourceId !== "string" || !sourceId.trim()) {
    return { allowed: false, reason: "invalid_registry_or_source_id", lineage: [] };
  }
  const visiting = new Set();
  const visited = new Set();
  const lineage = [];
  let denial = null;
  function visit(id) {
    if (denial) return;
    if (visiting.has(id)) { denial = "lineage_cycle"; return; }
    if (visited.has(id)) return;
    const raw = registryGet(registry, id);
    if (!raw) { denial = "missing_lineage_record"; return; }
    const validation = validateSourceRecord(raw);
    if (!validation.valid) { denial = validation.reason; return; }
    let record;
    try { record = snapshotSource(raw); } catch { denial = "invalid_source_record"; return; }
    if (record.source_id !== id) { denial = "source_id_mismatch"; return; }
    if (record.admission_state === "quarantined") { denial = "quarantined_ancestor"; return; }
    if (record.admission_state !== "approved") { denial = "source_not_approved"; return; }
    visiting.add(id);
    lineage.push(id);
    for (const parentId of record.lineage_ids) visit(parentId);
    visiting.delete(id);
    visited.add(id);
  }
  try { visit(sourceId); } catch { denial = "registry_reflection_failed"; }
  return denial ? { allowed: false, reason: denial, lineage } : { allowed: true, reason: null, lineage };
}

/** Evidence access requires an exact trusted grant and an approved, work-scoped lineage. */
export function authorizeSourceForEvidence(request) {
  let input;
  let grant;
  try {
    input = ownDataRecord(request, REQUEST_KEYS);
    grant = snapshotGrant(input.grant);
  } catch (error) {
    return { allowed: false, reason: error instanceof Error ? error.message : "invalid_request" };
  }
  if (typeof input.sourceId !== "string" || !input.sourceId.trim()) return { allowed: false, reason: "missing_source_id" };
  if (!registryIsMap(input.registry)) return { allowed: false, reason: "invalid_registry_or_source_id" };
  if (typeof grant.readerId !== "string" || !grant.readerId.trim()) return { allowed: false, reason: "missing_reader" };
  if (typeof grant.workId !== "string" || !grant.workId.trim()) return { allowed: false, reason: "missing_work" };
  if (typeof grant.editionId !== "string" || !grant.editionId.trim()) return { allowed: false, reason: "missing_edition" };
  if (!Number.isSafeInteger(grant.maxReadingUnit) || grant.maxReadingUnit < 0) return { allowed: false, reason: "invalid_reading_boundary" };
  if (typeof input.currentPolicyVersion !== "string" || grant.policyVersion !== input.currentPolicyVersion) {
    return { allowed: false, reason: "policy_version_mismatch" };
  }
  const resolved = resolveSourceLineage(input.sourceId, input.registry);
  if (!resolved.allowed) return resolved;
  for (const lineageId of resolved.lineage) {
    const raw = registryGet(input.registry, lineageId);
    let ancestor;
    try { ancestor = snapshotSource(raw); } catch { return { allowed: false, reason: "invalid_source_record" }; }
    if (ancestor.policy_version !== input.currentPolicyVersion) return { allowed: false, reason: "source_policy_version_mismatch" };
    if (!ancestor.work_ids.includes(grant.workId)) return { allowed: false, reason: "work_scope_mismatch" };
    if (!ancestor.edition_ids.includes(grant.editionId)) return { allowed: false, reason: "edition_scope_mismatch" };
    if (ancestor.spoiler_scope === "cross_work") return { allowed: false, reason: "cross_work_source_requires_separate_review" };
    if (ancestor.spoiler_level === "metadata_only" || ancestor.admission_state === "metadata_only") {
      return { allowed: false, reason: "metadata_is_not_evidence" };
    }
    if (ancestor.max_reading_unit > grant.maxReadingUnit) {
      return { allowed: false, reason: "source_exceeds_reading_boundary" };
    }
  }
  return { allowed: true, reason: null, lineage: resolved.lineage };
}
