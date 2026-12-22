const ALLOWED_CLASSES = new Set(["confirmed", "interpretation", "theory", "unknown"]);

/** Decide whether proposed claims have admitted evidence within reader progress.
 * Returns policy decisions only; never returns claim text or source passages.
 */
export function evaluateClaims({ claims, reader, catalog, sourcePolicy }) {
  if (!Array.isArray(claims) || !reader || !catalog || !sourcePolicy) {
    return { allowed: false, code: "INVALID_INPUT", claimDecisions: [] };
  }
  if (![reader.progressRevision, catalog.revision, sourcePolicy.revision].every(Number.isSafeInteger)) {
    return { allowed: false, code: "INVALID_REVISION", claimDecisions: [] };
  }
  const decisions = claims.map((claim, index) => {
    if (!claim || !ALLOWED_CLASSES.has(claim.classification)) return { index, allowed: false, code: "INVALID_CLAIM" };
    if (claim.classification === "unknown") return { index, allowed: true, code: "UNKNOWN_WITHOUT_ASSERTION" };
    if (!Array.isArray(claim.evidence) || claim.evidence.length === 0) return { index, allowed: false, code: "MISSING_EVIDENCE" };
    for (const evidence of claim.evidence) {
      if (!evidence || typeof evidence.sourceId !== "string" || typeof evidence.bookId !== "string" ||
          !Number.isSafeInteger(evidence.chapterIndex) || evidence.chapterIndex < 0) {
        return { index, allowed: false, code: "INVALID_EVIDENCE_LOCATOR" };
      }
      const source = sourcePolicy.sources?.[evidence.sourceId];
      if (!source || source.status !== "admitted") return { index, allowed: false, code: "SOURCE_NOT_ADMITTED" };
      if (!catalog.books?.[evidence.bookId] || !reader.progress?.[evidence.bookId] ||
          evidence.chapterIndex > reader.progress[evidence.bookId].maxReadableChapterIndex) {
        return { index, allowed: false, code: "BEYOND_READER_PROGRESS" };
      }
      if (source.bookId && source.bookId !== evidence.bookId) return { index, allowed: false, code: "SOURCE_BOOK_MISMATCH" };
    }
    return { index, allowed: true, code: "EVIDENCE_WITHIN_PROGRESS" };
  });
  const blocked = decisions.some((item) => !item.allowed);
  return {
    allowed: !blocked,
    code: blocked ? "CLAIM_GATE_REJECTED" : "CLAIMS_ADMITTED",
    revisions: { progress: reader.progressRevision, catalog: catalog.revision, sourcePolicy: sourcePolicy.revision },
    claimDecisions: decisions,
  };
}
