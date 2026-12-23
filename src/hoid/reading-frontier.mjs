/**
 * Provider-neutral, fail-closed authorization for chapter-scoped evidence.
 * This module handles metadata only; it never receives book text.
 */
const PROVENANCE = new Set([
  "directly_observed", "narrator_reported", "character_belief",
  "author_confirmed", "reader_inference", "unverified"
]);

function record(value, fields) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return fields.every((key) => Object.hasOwn(value, key));
}

export function authorizeEvidence(frontier, evidence) {
  if (!record(frontier, ["workId", "editionId", "manifestRevision", "maxUnitOrdinal", "progressRevision"])) {
    return { allowed: false, code: "INVALID_FRONTIER" };
  }
  if (!record(evidence, ["id", "workId", "editionId", "manifestRevision", "unitOrdinal", "admission", "provenance"])) {
    return { allowed: false, code: "INVALID_EVIDENCE" };
  }
  if (!Number.isSafeInteger(frontier.maxUnitOrdinal) || frontier.maxUnitOrdinal < 0 ||
      !Number.isSafeInteger(frontier.manifestRevision) || frontier.manifestRevision < 0 ||
      !Number.isSafeInteger(frontier.progressRevision) || frontier.progressRevision < 0) {
    return { allowed: false, code: "INVALID_FRONTIER_VERSION" };
  }
  if (!Number.isSafeInteger(evidence.unitOrdinal) || evidence.unitOrdinal < 0) {
    return { allowed: false, code: "INVALID_UNIT_ORDINAL" };
  }
  if (evidence.workId !== frontier.workId) return { allowed: false, code: "WORK_MISMATCH" };
  if (evidence.editionId !== frontier.editionId) return { allowed: false, code: "EDITION_MISMATCH" };
  if (evidence.manifestRevision !== frontier.manifestRevision) return { allowed: false, code: "MANIFEST_MISMATCH" };
  if (evidence.admission !== "admitted") return { allowed: false, code: "SOURCE_NOT_ADMITTED" };
  if (!PROVENANCE.has(evidence.provenance) || evidence.provenance === "unverified") {
    return { allowed: false, code: "PROVENANCE_NOT_USABLE" };
  }
  if (evidence.unitOrdinal > frontier.maxUnitOrdinal) {
    return { allowed: false, code: "BEYOND_READING_FRONTIER" };
  }
  return {
    allowed: true,
    code: "AUTHORIZED",
    authorization: Object.freeze({
      evidenceId: evidence.id,
      workId: frontier.workId,
      editionId: frontier.editionId,
      manifestRevision: frontier.manifestRevision,
      progressRevision: frontier.progressRevision,
      unitOrdinal: evidence.unitOrdinal,
      provenance: evidence.provenance
    })
  };
}

/**
 * A provider call must be released only against the same progress and
 * manifest revisions used during retrieval. Persistence must repeat this
 * comparison transactionally; this function is a preflight check only.
 */
export function canReleaseAnswer(snapshot, current) {
  const keys = ["workId", "editionId", "manifestRevision", "progressRevision"];
  if (!record(snapshot, keys) || !record(current, keys)) {
    return { allowed: false, code: "INVALID_RELEASE_SNAPSHOT" };
  }
  for (const key of keys) {
    if (snapshot[key] !== current[key]) {
      return { allowed: false, code: "SNAPSHOT_CHANGED", field: key };
    }
  }
  return { allowed: true, code: "SNAPSHOT_CURRENT" };
}
