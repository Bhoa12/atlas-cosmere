import { authorizeEvidence as authorizeChapterEvidence } from "../security/evidence-spoiler-gate.mjs";

/**
 * Adds source-integrity and spoiler-risk checks around the canonical chapter
 * frontier gate. It deliberately delegates reading-progress authorization
 * instead of maintaining a second implementation of that policy.
 */
const DENY = (code) => Object.freeze({ allowed: false, code });
const nonEmpty = (value) => typeof value === "string" && value.length > 0;

export function authorizeEvidence({ reader, progress, source, evidence, consent = null }) {
  if (!reader || !progress || !source || !evidence) return DENY("MISSING_CONTEXT");
  if (!nonEmpty(reader.readerId) || !nonEmpty(progress.readerId) ||
      reader.readerId !== progress.readerId) return DENY("READER_MISMATCH");

  for (const key of ["sourceId", "workId", "editionId", "manifestRevision", "digest", "status", "spoilerRisk"]) {
    if (!nonEmpty(source[key])) return DENY("INVALID_SOURCE");
  }
  for (const key of ["sourceId", "editionId", "manifestRevision", "digest", "unitId"]) {
    if (!nonEmpty(evidence[key])) return DENY("INVALID_EVIDENCE");
  }
  if (evidence.sourceId !== source.sourceId) return DENY("SOURCE_MISMATCH");
  if (evidence.editionId !== source.editionId) return DENY("EDITION_MISMATCH");
  if (evidence.manifestRevision !== source.manifestRevision) return DENY("MANIFEST_MISMATCH");
  if (evidence.digest !== source.digest) return DENY("SOURCE_DIGEST_MISMATCH");
  if (source.status !== "verified") return DENY("SOURCE_NOT_VERIFIED");

  if (!["low", "medium", "high", "critical"].includes(source.spoilerRisk)) {
    return DENY("UNKNOWN_SPOILER_RISK");
  }
  if (source.spoilerRisk === "high" || source.spoilerRisk === "critical") {
    const validConsent = consent &&
      consent.readerId === reader.readerId &&
      consent.workId === source.workId &&
      consent.sourceDigest === source.digest &&
      consent.scope === "single-source-request" &&
      consent.explicit === true;
    if (!validConsent) return DENY("EXPLICIT_SPOILER_CONSENT_REQUIRED");
  }

  if (!Number.isSafeInteger(evidence.unitOrdinal) || evidence.unitOrdinal < 1 ||
      !Array.isArray(evidence.requiredUnitOrdinals) ||
      evidence.requiredUnitOrdinals.some((n) => !Number.isSafeInteger(n) || n < 1)) {
    return DENY("UNKNOWN_UNIT_OR_DEPENDENCY_CLOSURE");
  }

  const sourceUnits = [evidence.unitOrdinal, ...evidence.requiredUnitOrdinals]
    .map((chapterOrdinal) => ({
      workId: source.workId,
      editionId: source.editionId,
      chapterOrdinal
    }));
  const frontier = authorizeChapterEvidence({
    evidence: { id: evidence.unitId, sourceUnits },
    progress
  });
  if (!frontier.allowed) return DENY(frontier.code);
  return Object.freeze({
    allowed: true,
    code: "AUTHORIZED_WITH_VERIFIED_SOURCE",
    evidenceId: evidence.unitId,
    sourceDigest: source.digest
  });
}
