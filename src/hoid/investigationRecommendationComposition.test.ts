import { describe, expect, it } from "vitest";
import { getHoidEditorialRegistryStatus } from "./editorialRegistry";
import { getHoidInvestigationRecommendationRegistryStatus } from "./investigationRecommendationRegistry";
import {
  createHoidProductionInvestigationRecommendationRenderer,
} from "./investigationRecommendationComposition";

describe("Hoid production investigation recommendation composition", () => {
  it("fails closed while the production editorial and assignment registries are empty", () => {
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
    expect(getHoidInvestigationRecommendationRegistryStatus()).toBe("empty");
    expect(createHoidProductionInvestigationRecommendationRenderer()).toEqual({
      status: "unavailable",
      reason: "production-registry-incomplete",
    });
  });
});
