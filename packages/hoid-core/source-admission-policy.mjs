/**
 * Provider-neutral source admission and quarantine policy.
 * This module handles metadata only; it never loads source content.
 */

export const SOURCE_STATES = Object.freeze([
  "declared", "quarantined", "metadata_only", "review_required", "approved", "rejected",
]);
export const SPOILER_SCOPES = Object.freeze(["none", "work_specific", "cross_work", "unknown"]);
export const SPOILER_LEVELS = Object.freeze(["metadata_only", "minor", "major", "full", "unknown"]);
export const SOURCE_KINDS = Object.freeze(["private_edition", "publisher_metadata", "author_event", "interview", "community_reference", "other"]);

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

export function validateSourceRecord(record) {
  if (!isRecord(record)) return { valid: false, reason: "record_not_object" };
  const required = ["source_id", "source_kind", "work_ids", "spoiler_scope", "spoiler_level",
    "admission_state", "lineage_ids", "policy_version"];
  for (const key of required) {
    if (!own(record, key)) return { valid: false, reason: `missing_${key}` };
  }
  if (typeof record.source_id !== "string" || !record.source_id.trim()) return { valid: false, reason: "invalid_source_id" };
  if (!SOURCE_KINDS.includes(record.source_kind)) return { valid: false, reason: "invalid_source_kind" };
  if (!Array.isArray(record.work_ids) || record.work_ids.some(id => typeof id !== "string" || !id.trim())) {
    return { valid: false, reason: "invalid_work_ids" };
  }
  if (!Array.isArray(record.lineage_ids) || record.lineage_ids.some(id => typeof id !== "string" || !id.trim())) {
    return { valid: false, reason: "invalid_lineage_ids" };
  }
  if (!SOURCE_STATES.includes(record.admission_state)) return { valid: false, reason: "invalid_admission_state" };
  if (!SPOILER_SCOPES.includes(record.spoiler_scope)) return { valid: false, reason: "invalid_spoiler_scope" };
  if (!SPOILER_LEVELS.includes(record.spoiler_level)) return { valid: false, reason: "invalid_spoiler_level" };
  if (typeof record.policy_version !== "string" || !record.policy_version.trim()) {
    return { valid: false, reason: "invalid_policy_version" };
  }
  if (record.spoiler_scope === "unknown" || record.spoiler_level === "unknown") {
    return { valid: false, reason: "unknown_spoiler_classification" };
  }
  return { valid: true, reason: null };
}

/**
 * Resolve a source and all ancestors. Any missing record, cycle, invalid record,
 * quarantine, rejection, or non-approved ancestor denies evidence retrieval.
 */
export function resolveSourceLineage(sourceId, registry) {
  if (!(registry instanceof Map) || typeof sourceId !== "string" || !sourceId.trim()) {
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
    const record = registry.get(id);
    if (!record) { denial = "missing_lineage_record"; return; }
    const validation = validateSourceRecord(record);
    if (!validation.valid) { denial = validation.reason; return; }
    if (record.source_id !== id) { denial = "source_id_mismatch"; return; }
    if (record.admission_state === "quarantined") { denial = "quarantined_ancestor"; return; }
    if (record.admission_state !== "approved") { denial = "source_not_approved"; return; }

    visiting.add(id);
    lineage.push(id);
    for (const parentId of record.lineage_ids) visit(parentId);
    visiting.delete(id);
    visited.add(id);
  }

  visit(sourceId);
  return denial
    ? { allowed: false, reason: denial, lineage }
    : { allowed: true, reason: null, lineage };
}

/**
 * Evidence access requires an approved, non-quarantined lineage and an exact
 * reader/work/policy grant. Public visibility or metadata-only admission is not
 * sufficient for narrative evidence.
 */
export function authorizeSourceForEvidence({ sourceId, registry, grant, currentPolicyVersion }) {
  if (!isRecord(grant)) return { allowed: false, reason: "missing_grant" };
  if (typeof grant.readerId !== "string" || !grant.readerId.trim()) return { allowed: false, reason: "missing_reader" };
  if (typeof grant.workId !== "string" || !grant.workId.trim()) return { allowed: false, reason: "missing_work" };
  if (typeof grant.editionId !== "string" || !grant.editionId.trim()) return { allowed: false, reason: "missing_edition" };
  if (grant.policyVersion !== currentPolicyVersion) return { allowed: false, reason: "policy_version_mismatch" };

  const resolved = resolveSourceLineage(sourceId, registry);
  if (!resolved.allowed) return resolved;
  const source = registry.get(sourceId);
  for (const lineageId of resolved.lineage) {
    const ancestor = registry.get(lineageId);
    if (ancestor.policy_version !== currentPolicyVersion) return { allowed: false, reason: "source_policy_version_mismatch" };
    if (!ancestor.work_ids.includes(grant.workId)) return { allowed: false, reason: "work_scope_mismatch" };
    if (ancestor.spoiler_scope === "cross_work") return { allowed: false, reason: "cross_work_source_requires_separate_review" };
    if (ancestor.spoiler_level === "metadata_only") return { allowed: false, reason: "metadata_is_not_evidence" };
  }
  if (source.spoiler_level === "metadata_only" || source.admission_state === "metadata_only") {
    return { allowed: false, reason: "metadata_is_not_evidence" };
  }
  if (!Number.isSafeInteger(grant.maxReadingUnit) || grant.maxReadingUnit < 0) {
    return { allowed: false, reason: "invalid_reading_boundary" };
  }
  if (!Number.isSafeInteger(source.max_reading_unit) || source.max_reading_unit < 0) {
    return { allowed: false, reason: "source_reading_boundary_missing" };
  }
  if (source.max_reading_unit > grant.maxReadingUnit) {
    return { allowed: false, reason: "source_exceeds_reading_boundary" };
  }
  return { allowed: true, reason: null, lineage: resolved.lineage };
}
