import { describe, expect, it } from "vitest";
import { getHoidEditorialRegistryStatus } from "./editorialRegistry";
import { getHoidInvestigationRecommendationRegistryStatus } from "./investigationRecommendationRegistry";
import {
  createHoidProductionInvestigationRecommendationService,
  isHoidProductionInvestigationRecommendationService,
  isHoidProductionInvestigationRecommendationExecution,
} from "./investigationRecommendationComposition";

describe("Hoid production investigation recommendation composition", () => {
  it("fails closed while the production editorial and assignment registries are empty", () => {
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
    expect(getHoidInvestigationRecommendationRegistryStatus()).toBe("empty");
    expect(createHoidProductionInvestigationRecommendationService()).toEqual({
      status: "unavailable",
      reason: "production-registry-incomplete",
    });
  });

  it("does not accept a structurally forged production service or execution", () => {
    expect(isHoidProductionInvestigationRecommendationService({
      recommend: () => ({ status: "ready" }),
    })).toBe(false);
    expect(isHoidProductionInvestigationRecommendationExecution({
      status: "ready",
      stage: "evidence-authorized",
      recommendations: {},
      rationales: {},
    })).toBe(false);
  });
});
