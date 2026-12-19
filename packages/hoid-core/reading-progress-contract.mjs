/**
 * Canonical, provider-neutral reading progress contract.
 * Positions are edition-specific and count only completed units.
 * A currently opened/started unit never advances the spoiler boundary.
 */
const deny = (reason) => Object.freeze({ allowed: false, reason });

export function createProgressSnapshot(input) {
  if (!input || typeof input !== "object") throw new TypeError("progress_required");
  const { readerId, workId, editionId, revision, completedThrough, currentUnitId, currentUnitOrdinal } = input;
  if (![readerId, workId, editionId].every(v => typeof v === "string" && v.trim())) throw new TypeError("identity_fields_required");
  if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError("invalid_revision");
  if (!Number.isSafeInteger(completedThrough) || completedThrough < 0) throw new TypeError("invalid_completed_boundary");
  if (currentUnitId != null && (typeof currentUnitId !== "string" || !currentUnitId.trim())) throw new TypeError("invalid_current_unit");
  if (currentUnitOrdinal != null && (!Number.isSafeInteger(currentUnitOrdinal) || currentUnitOrdinal < 1)) throw new TypeError("invalid_current_ordinal");
  if (currentUnitOrdinal != null && currentUnitOrdinal <= completedThrough) throw new TypeError("current_unit_already_completed");
  return Object.freeze({ readerId, workId, editionId, revision, completedThrough, currentUnitId: currentUnitId ?? null, currentUnitOrdinal: currentUnitOrdinal ?? null });
}

export function authorizeUnitEvidence(snapshot, evidence) {
  if (!snapshot || !evidence || typeof evidence !== "object") return deny("missing_context");
  if (typeof evidence.workId !== "string" || typeof evidence.editionId !== "string" ||
      !Number.isSafeInteger(evidence.unitOrdinal) || evidence.unitOrdinal < 1) return deny("invalid_evidence_position");
  if (evidence.workId !== snapshot.workId) return deny("different_work");
  if (evidence.editionId !== snapshot.editionId) return deny("different_edition");
  if (evidence.unitOrdinal > snapshot.completedThrough) return deny("unit_not_completed");
  return Object.freeze({ allowed: true, reason: "completed_unit", readerRevision: snapshot.revision });
}

/**
 * Pure compare-and-swap decision. Persistence must enforce the same expectedRevision
 * atomically; this helper does not claim to provide database concurrency control.
 */
export function evaluateProgressAdvance(current, command) {
  if (!current || !command) return deny("missing_context");
  if (!Number.isSafeInteger(command.expectedRevision) || command.expectedRevision !== current.revision) return deny("revision_conflict");
  if (command.workId !== current.workId || command.editionId !== current.editionId) return deny("scope_mismatch");
  if (!Number.isSafeInteger(command.completedThrough) || command.completedThrough < current.completedThrough) return deny("progress_cannot_move_backwards");
  if (command.completedThrough === current.completedThrough) return Object.freeze({ allowed: true, changed: false, nextRevision: current.revision });
  return Object.freeze({ allowed: true, changed: true, nextRevision: current.revision + 1, completedThrough: command.completedThrough });
}
