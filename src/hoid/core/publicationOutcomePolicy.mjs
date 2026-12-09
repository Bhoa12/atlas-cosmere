const OUTCOMES = new Set(["committed", "not_committed", "unknown"]);

/**
 * Classify a host publication result without guessing after an uncertain commit.
 * This is a pure policy helper; it does not provide storage atomicity.
 */
export function classifyPublicationOutcome(result) {
  if (!result || typeof result !== "object" || !OUTCOMES.has(result.outcome)) {
    return Object.freeze({ decision: "abstain", retry: false, reason: "invalid_outcome" });
  }

  if (result.outcome === "committed") {
    return Object.freeze({ decision: "published", retry: false, reason: "committed" });
  }

  if (result.outcome === "not_committed") {
    return Object.freeze({ decision: "not_published", retry: true, reason: "not_committed" });
  }

  return Object.freeze({ decision: "reconcile", retry: false, reason: "outcome_unknown" });
}

/**
 * Cancellation after a publication attempt cannot establish whether the host
 * committed. The caller must reconcile using the same idempotency key.
 */
export function resolveCancellationRace({ cancelled, publicationAttempted, outcome }) {
  if (cancelled !== true || publicationAttempted !== true) {
    return Object.freeze({ decision: "cancelled", retry: false, reason: "cancelled_before_commit" });
  }

  const classified = classifyPublicationOutcome({ outcome });
  if (classified.decision === "published") {
    return Object.freeze({ decision: "published", retry: false, reason: "commit_won_race" });
  }
  if (classified.decision === "not_published") {
    return Object.freeze({ decision: "cancelled", retry: false, reason: "cancel_won_race" });
  }
  return Object.freeze({ decision: "reconcile", retry: false, reason: "commit_status_unknown" });
}
