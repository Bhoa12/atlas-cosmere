/**
 * Provider-neutral external-source authorization.
 * Metadata only: this module never stores or returns copyrighted source text.
 * Fail closed when provenance, review, scope, or trusted progress is incomplete.
 */

const DENY = (reason) => Object.freeze({ allowed: false, reason });

export function authorizeExternalSource(source, readerState) {
  if (!source || typeof source !== "object" || !readerState || typeof readerState !== "object") {
    return DENY("missing_context");
  }
  if (source.reviewStatus !== "approved") return DENY("source_not_approved");
  if (source.quarantined === true) return DENY("source_quarantined");
  if (!source.sourceId || !source.provenance?.url || !source.provenance?.publishedAt) {
    return DENY("incomplete_provenance");
  }
  if (!readerState.authenticated || !Number.isInteger(readerState.revision)) {
    return DENY("untrusted_reader_state");
  }

  const scope = source.spoilerScope;
  if (!scope || !["work", "chapter", "global_cosmere"].includes(scope.kind)) {
    return DENY("unknown_scope");
  }

  if (scope.kind === "global_cosmere") {
    if (readerState.globalSpoilerConsent !== true || readerState.allCatalogWorksCompleted !== true) {
      return DENY("global_scope_requires_explicit_consent_and_completion");
    }
    return Object.freeze({ allowed: true, reason: "global_scope_authorized", readerRevision: readerState.revision });
  }

  if (!scope.workId) return DENY("missing_work_scope");
  const progress = readerState.completedThroughByWork?.[scope.workId];
  if (!Number.isInteger(progress) || progress < 0) return DENY("work_progress_unknown");

  if (scope.kind === "chapter") {
    if (!Number.isInteger(scope.requiredChapter) || scope.requiredChapter < 0) {
      return DENY("invalid_chapter_boundary");
    }
    if (progress < scope.requiredChapter) return DENY("chapter_not_completed");
  } else {
    if (scope.requiredCompletedThrough !== undefined &&
        (!Number.isInteger(scope.requiredCompletedThrough) || scope.requiredCompletedThrough < 0)) {
      return DENY("invalid_work_boundary");
    }
    if (progress < (scope.requiredCompletedThrough ?? 0)) return DENY("work_not_completed");
  }

  return Object.freeze({ allowed: true, reason: "scope_authorized", readerRevision: readerState.revision });
}
