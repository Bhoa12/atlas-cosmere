import { describe, expect, it } from "vitest";
import {
  createHoidExactClaimSetSelector,
  isHoidTrustedNarrativeGraphAnswerSession,
} from "./trustedNarrativeGraphAnswerBridge";
import {
  isHoidTrustedNarrativeKnowledgeGraphPreview,
} from "./trustedNarrativeKnowledgeGraphPreview";
import type { HoidExactClaimSelectionRequest } from "./exactUnitEvidenceRuntime";

function selectionRequest(candidateIds: readonly string[], maxClaims = 3): HoidExactClaimSelectionRequest {
  return Object.freeze({
    schemaVersion: 3,
    requestFingerprint: "a".repeat(64),
    question: "Synthetic question",
    intent: "explain",
    candidates: Object.freeze(candidateIds.map(id => Object.freeze({
      id,
      text: "Synthetic candidate",
      evidenceIds: Object.freeze(["evidence.one"]),
    }))),
    selectionBudget: Object.freeze({
      maxClaims,
      maxEvidence: 12,
      maxWorks: 4,
      maxCharacters: 18_000,
      minimumWorks: 1,
      requireSegmentProvenance: true,
      requireCrossWorkSegment: false,
    }),
  });
}

describe("Hoid trusted narrative graph answer bridge contracts", () => {
  it("rejects structurally forged previews and sessions", () => {
    expect(isHoidTrustedNarrativeKnowledgeGraphPreview(Object.freeze({
      status: "review-authorized-preview",
      projection: Object.freeze({}),
      envelope: Object.freeze({}),
      productionActivation: "not-activated",
      promotionAllowed: false,
      productionWritePerformed: false,
    }))).toBe(false);
    expect(isHoidTrustedNarrativeGraphAnswerSession(Object.freeze({
      kind: "hoid-trusted-narrative-graph-answer-session",
      providerContext: Object.freeze({}),
      answerReviewPath: () => null,
    }))).toBe(false);
  });

  it("creates a selector that returns only the exact path claim IDs in path order", async () => {
    const selector = createHoidExactClaimSetSelector(["claim.alpha", "claim.beta"]);
    expect(selector).not.toBeNull();
    if (!selector) return;
    const request = selectionRequest(["claim.beta", "claim.alpha", "claim.other"]);
    const selected = await selector.selectClaims(request, { signal: new AbortController().signal });
    expect(selected).toEqual({
      schemaVersion: 3,
      requestFingerprint: "a".repeat(64),
      claimIds: ["claim.alpha", "claim.beta"],
    });
  });

  it("rejects a path selector when a claim is outside the current signed candidate set", async () => {
    const selector = createHoidExactClaimSetSelector(["claim.alpha", "claim.missing"]);
    expect(selector).not.toBeNull();
    if (!selector) return;
    const selected = await selector.selectClaims(
      selectionRequest(["claim.alpha"]),
      { signal: new AbortController().signal },
    );
    expect(selected).toBeNull();
  });

  it("rejects a path selector when the current depth budget is too small", async () => {
    const selector = createHoidExactClaimSetSelector(["claim.alpha", "claim.beta"]);
    expect(selector).not.toBeNull();
    if (!selector) return;
    const selected = await selector.selectClaims(
      selectionRequest(["claim.alpha", "claim.beta"], 1),
      { signal: new AbortController().signal },
    );
    expect(selected).toBeNull();
  });

  it("rejects duplicate or malformed claim IDs", () => {
    expect(createHoidExactClaimSetSelector(["claim.alpha", "claim.alpha"])).toBeNull();
    expect(createHoidExactClaimSetSelector(["claim alpha"])).toBeNull();
    expect(createHoidExactClaimSetSelector([])).toBeNull();
  });
});
