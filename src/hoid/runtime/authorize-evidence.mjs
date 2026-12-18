/**
 * Fail-closed authorization for a single evidence unit.
 * Pure policy: no provider, storage, clock, or network dependency.
 */
const DENY = (code) => Object.freeze({ allowed: false, code });

export function authorizeEvidence({ reader, progress, source, evidence, consent = null }) {
  if (!reader || !progress || !source || !evidence) return DENY("missing_context");

  const required = (value, fields) =>
    fields.every((field) => typeof value[field] === "string" && value[field].length > 0);

  if (!required(reader, ["readerId"])) return DENY("invalid_reader");
  if (!required(progress, ["readerId", "workId", "editionId", "manifestRevision"])) {
    return DENY("invalid_progress");
  }
  if (!required(source, ["sourceId", "workId", "editionId", "manifestRevision", "digest", "status", "spoilerRisk"])) {
    return DENY("invalid_source");
  }
  if (!required(evidence, ["sourceId", "digest", "manifestRevision", "unitId"])) {
    return DENY("invalid_evidence");
  }

  if (progress.readerId !== reader.readerId) return DENY("reader_mismatch");
  if (progress.workId !== source.workId || evidence.sourceId !== source.sourceId) {
    return DENY("work_or_source_mismatch");
  }
  if (progress.editionId !== source.editionId || evidence.editionId !== source.editionId) {
    return DENY("edition_mismatch");
  }
  if (progress.manifestRevision !== source.manifestRevision ||
      evidence.manifestRevision !== source.manifestRevision) {
    return DENY("manifest_mismatch");
  }
  if (evidence.digest !== source.digest) return DENY("digest_mismatch");
  if (source.status !== "verified") return DENY("source_not_verified");

  const ordinal = evidence.unitOrdinal;
  const frontier = progress.completedThroughOrdinal;
  if (!Number.isSafeInteger(ordinal) || ordinal < 0 ||
      !Number.isSafeInteger(frontier) || frontier < 0) {
    return DENY("unknown_reading_position");
  }
  if (ordinal > frontier) return DENY("beyond_reading_frontier");

  const dependencies = evidence.requiredUnitOrdinals;
  if (!Array.isArray(dependencies) ||
      dependencies.some((n) => !Number.isSafeInteger(n) || n < 0)) {
    return DENY("unknown_dependency_closure");
  }
  if (dependencies.some((n) => n > frontier)) return DENY("dependency_not_read");

  const risk = source.spoilerRisk;
  if (!["low", "medium", "high", "critical"].includes(risk)) {
    return DENY("unknown_spoiler_risk");
  }
  if (risk === "high" || risk === "critical") {
    const consentValid = consent &&
      consent.readerId === reader.readerId &&
      consent.workId === progress.workId &&
      consent.sourceDigest === source.digest &&
      consent.scope === "single-source-request" &&
      consent.explicit === true;
    if (!consentValid) return DENY("explicit_spoiler_consent_required");
  }

  return Object.freeze({
    allowed: true,
    code: "authorized",
    authorization: Object.freeze({
      readerId: reader.readerId,
      workId: progress.workId,
      editionId: progress.editionId,
      manifestRevision: progress.manifestRevision,
      sourceId: source.sourceId,
      sourceDigest: source.digest,
      unitId: evidence.unitId,
      unitOrdinal: ordinal
    })
  });
}
