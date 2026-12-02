import {
  createHoidApprovedRecommendationRenderer,
  type HoidApprovedRecommendationRenderer,
} from "./evidenceRuntime";
import {
  createHoidEditorialRuntime,
  getHoidEditorialRegistryStatus,
} from "./editorialRegistry";
import {
  getHoidInvestigationRecommendationRegistryStatus,
} from "./investigationRecommendationRegistry";

export type HoidProductionInvestigationRecommendationRendererResult =
  | Readonly<{
      status: "ready";
      renderer: HoidApprovedRecommendationRenderer;
    }>
  | Readonly<{
      status: "unavailable";
      reason: "production-registry-incomplete" | "runtime-unavailable";
    }>;

/**
 * Production-only composition root for recommendation rendering.
 *
 * It deliberately accepts no runtime config, renderer, or provider from the
 * caller. The only possible runtime is built from the code-owned editorial
 * registry, and the renderer is minted only after both editorial claims and
 * reviewed subject/topic assignments are present.
 */
export function createHoidProductionInvestigationRecommendationRenderer():
  HoidProductionInvestigationRecommendationRendererResult {
  if (
    getHoidEditorialRegistryStatus() !== "ready" ||
    getHoidInvestigationRecommendationRegistryStatus() !== "ready"
  ) {
    return Object.freeze({
      status: "unavailable" as const,
      reason: "production-registry-incomplete" as const,
    });
  }

  const runtime = createHoidEditorialRuntime(null);
  if (!runtime) {
    return Object.freeze({ status: "unavailable" as const, reason: "runtime-unavailable" as const });
  }

  const renderer = createHoidApprovedRecommendationRenderer(runtime);
  if (!renderer) {
    return Object.freeze({ status: "unavailable", reason: "runtime-unavailable" });
  }

  return Object.freeze({ status: "ready" as const, renderer });
}
