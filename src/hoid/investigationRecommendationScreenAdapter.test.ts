import { describe, expect, it } from "vitest";
import {
  isHoidScreenInvestigationRecommendationViewCurrent,
  projectHoidInvestigationRecommendationsForScreen,
} from "./investigationRecommendationScreenAdapter";

describe("investigation recommendation screen adapter", () => {
  it("rejects provider-shaped and serialized executions", () => {
    const providerValue = {
      status: "ready",
      stage: "evidence-authorized",
      recommendations: { status: "ready", items: [] },
      rationales: { status: "ready", items: [] },
    };
    expect(projectHoidInvestigationRecommendationsForScreen(providerValue)).toEqual({
      status: "unavailable",
      reason: "untrusted-execution",
    });
    expect(projectHoidInvestigationRecommendationsForScreen(JSON.parse(JSON.stringify(providerValue)))).toEqual({
      status: "unavailable",
      reason: "untrusted-execution",
    });
  });

  it("does not treat an untrusted view as current", () => {
    expect(isHoidScreenInvestigationRecommendationViewCurrent({
      status: "ready",
      progressRevision: 4,
      scopeFingerprint: "a".repeat(64),
      items: [],
    }, 4, "a".repeat(64))).toBe(false);
  });
});
