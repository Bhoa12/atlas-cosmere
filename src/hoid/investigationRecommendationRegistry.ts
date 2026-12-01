import type { HoidInvestigationRecommendationAssignment } from "./investigationRecommendationAssignment";

/**
 * Production assignment registry.
 *
 * Intentionally empty until an original recommendation claim has been
 * reviewed, its exact evidence tuple is attested, and its subject/domain/topic
 * mapping is approved. Never populate this registry from model output,
 * imported EPUB text, or user-editable storage.
 */
export const HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS:
  readonly HoidInvestigationRecommendationAssignment[] = Object.freeze([]);

export function getHoidInvestigationRecommendationRegistryStatus(): "empty" | "ready" {
  return HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS.length > 0 ? "ready" : "empty";
}
