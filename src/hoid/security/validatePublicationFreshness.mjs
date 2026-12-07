/**
 * Publication-time freshness check.
 * The caller must obtain both revision tokens from the authoritative progress store.
 * This module does not publish or generate content.
 */
export function validatePublicationFreshness(input) {
  try {
    if (!input || typeof input !== "object") {
      return { publishable: false, reason: "invalid_input" };
    }
    const { authorizedEvidence, authorizedProgressRevision, currentProgressRevision } = input;
    if (typeof authorizedProgressRevision !== "string" || authorizedProgressRevision.length === 0 ||
        typeof currentProgressRevision !== "string" || currentProgressRevision.length === 0) {
      return { publishable: false, reason: "missing_revision" };
    }
    if (authorizedProgressRevision !== currentProgressRevision) {
      return { publishable: false, reason: "progress_changed" };
    }
    if (!Array.isArray(authorizedEvidence)) {
      return { publishable: false, reason: "invalid_evidence" };
    }
    if (authorizedEvidence.length === 0) {
      return { publishable: false, reason: "invalid_evidence" };
    }
    for (let i = 0; i < authorizedEvidence.length; i += 1) {
      if (!Object.prototype.hasOwnProperty.call(authorizedEvidence, i) ||
          authorizedEvidence[i] == null) {
        return { publishable: false, reason: "invalid_evidence" };
      }
    }
    return { publishable: true, reason: "fresh" };
  } catch {
    return { publishable: false, reason: "inspection_failed" };
  }
}
