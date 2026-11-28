import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));

describe("Hoid screen continuity composition", () => {
  it("composes the latest visible turn and only current recommendation envelopes", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("createHoidConversationContinuitySnapshot({");
    expect(screen).toContain("const latestVisibleTurn = [...visibleMessages].reverse()");
    expect(screen).toContain("continuityRecommendationCandidates");
    expect(screen).toContain("recommendationsAreCurrent && recommendationPresentation");
    expect(screen).toContain("topicRecommendationsAreCurrent && topicRecommendations");
    expect(screen).toContain("curatedPathProjection.progressScope.fingerprint === liveProgressScope.fingerprint");
    expect(screen).toContain("resumeRecommendationInContinuity");
    expect(screen).toContain("topicRecommendationInContinuity");
    expect(screen).toContain("curatedPathInContinuity");
  });

  it("uses the composed snapshot as the render gate for all three recommendation surfaces", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("{resumeRecommendationInContinuity && recommendationPresentation?.display.status");
    expect(screen).toContain("{topicRecommendationInContinuity && topicRecommendations?.status === 'ready'");
    expect(screen).toContain("{curatedPathInContinuity &&");
    expect(screen).not.toContain("setConversationContinuitySnapshot");
    expect(screen).not.toContain("JSON.stringify(conversationContinuitySnapshot)");
  });
});
