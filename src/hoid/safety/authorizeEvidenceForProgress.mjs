/**
 * Bind retrieved evidence to an authenticated source and the reader's resolved position.
 * This is a scope gate, not a substitute for cross-work spoiler policy or citation validation.
 */
export function authorizeEvidenceForProgress({ sourceAccess, progress, evidence }) {
  const deny = (reason) => ({ ok: false, reason });
  try {
    if (!sourceAccess || sourceAccess.ok !== true ||
        !progress || progress.status !== "resolved" ||
        !evidence || typeof evidence !== "object") return deny("missing-or-unresolved-context");

    const scope = ["workId", "editionId", "manifestRevision"];
    if (typeof sourceAccess.workId !== "string" ||
        typeof sourceAccess.editionId !== "string" ||
        typeof sourceAccess.manifestRevision !== "string" ||
        typeof progress.workId !== "string" ||
        typeof progress.editionId !== "string" ||
        typeof progress.revision !== "string" ||
        scope.some((key) => {
          const progressKey = key === "manifestRevision" ? "revision" : key;
          return sourceAccess[key] !== progress[progressKey];
        })) return deny("scope-mismatch");

    if (typeof sourceAccess.sourceId !== "string" || !sourceAccess.sourceId.trim() ||
        typeof sourceAccess.verificationId !== "string" || !sourceAccess.verificationId.trim() ||
        evidence.workId !== sourceAccess.workId ||
        evidence.editionId !== sourceAccess.editionId ||
        evidence.manifestRevision !== sourceAccess.manifestRevision ||
        evidence.sourceId !== sourceAccess.sourceId ||
        evidence.sourceVerificationId !== sourceAccess.verificationId) {
      return deny("evidence-source-mismatch");
    }

    if (typeof evidence.evidenceId !== "string" || !evidence.evidenceId.trim() ||
        typeof evidence.unitId !== "string" || !evidence.unitId.trim() ||
        !Number.isSafeInteger(evidence.unitOrdinal) || evidence.unitOrdinal < 0 ||
        !Number.isSafeInteger(progress.ordinal) || progress.ordinal < 0 ||
        evidence.unitOrdinal > progress.ordinal) return deny("evidence-beyond-progress");

    return {
      ok: true,
      evidenceId: evidence.evidenceId,
      workId: evidence.workId,
      editionId: evidence.editionId,
      manifestRevision: evidence.manifestRevision,
      sourceId: evidence.sourceId,
      sourceVerificationId: evidence.sourceVerificationId,
      unitId: evidence.unitId,
      unitOrdinal: evidence.unitOrdinal,
    };
  } catch {
    return deny("invalid-input");
  }
}
