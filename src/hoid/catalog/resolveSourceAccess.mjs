/**
 * Resolve whether a catalogued source may be queried.
 * Catalog membership alone never grants content availability.
 * The injected verifier is responsible for authenticating the availability record.
 */
export function resolveSourceAccess({ work, accessRecord, verifyAccessRecord }) {
  const deny = (reason) => ({ ok: false, reason });
  try {
    if (!work || typeof work.id !== "string" || !work.id.trim()) return deny("invalid-work");
    if (typeof verifyAccessRecord !== "function" || verifyAccessRecord(accessRecord) !== true) {
      return deny("access-record-unverified");
    }
    if (!accessRecord || accessRecord.status !== "available" ||
        accessRecord.workId !== work.id ||
        typeof accessRecord.sourceId !== "string" || !accessRecord.sourceId.trim() ||
        typeof accessRecord.editionId !== "string" || !accessRecord.editionId.trim() ||
        typeof accessRecord.manifestRevision !== "string" || !accessRecord.manifestRevision.trim() ||
        typeof accessRecord.verificationId !== "string" || !accessRecord.verificationId.trim()) {
      return deny("source-unavailable-or-mismatched");
    }
    return {
      ok: true,
      workId: accessRecord.workId,
      sourceId: accessRecord.sourceId,
      editionId: accessRecord.editionId,
      manifestRevision: accessRecord.manifestRevision,
      verificationId: accessRecord.verificationId
    };
  } catch {
    return deny("verification-error");
  }
}
