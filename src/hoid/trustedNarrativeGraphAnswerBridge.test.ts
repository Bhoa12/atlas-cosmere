import { describe, expect, it } from "vitest";
import {
  createHoidExactClaimSetSelector,
  createHoidTrustedNarrativeGraphProviderContext,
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
  it("sends only nodes and edges that occur on the selected visible paths", () => {
    const evidence = (id: string) => Object.freeze({
      id, kind: "evidence" as const, evidenceKind: "character" as const,
      aliases: Object.freeze(["Synthetic " + id]), summary: "Synthetic evidence summary.",
      referencedAsEntity: true,
    });
    const claim = (id: string) => Object.freeze({
      id, kind: "claim" as const, text: "Synthetic reviewed explanation.",
      intent: "explain" as const, assertionKind: "relationship",
    });
    const view = Object.freeze({
      schemaVersion: 1,
      kind: "hoid-narrative-knowledge-graph-view",
      nodes: Object.freeze([evidence("e0"), claim("c0"), evidence("e1"), evidence("e2"), claim("c1")]),
      edges: Object.freeze([
        Object.freeze({ id: "r0", from: "e0", to: "c0", relation: "supports-claim" as const }),
        Object.freeze({ id: "r1", from: "c0", to: "e1", relation: "references-entity" as const }),
        Object.freeze({ id: "r2", from: "e2", to: "c1", relation: "supports-claim" as const }),
        Object.freeze({ id: "r3", from: "c1", to: "e0", relation: "references-entity" as const }),
      ]),
    });
    const context = createHoidTrustedNarrativeGraphProviderContext(view, [
      Object.freeze({
        nodeAliases: Object.freeze(["e0", "c0", "e1"]),
        claimAliases: Object.freeze(["c0"]),
      }),
    ]);
    expect(context?.graph.nodes.map(node => node.id)).toEqual(["e0", "c0", "e1"]);
    expect(context?.graph.edges.map(edge => edge.id)).toEqual(["r0", "r1"]);
    expect(context?.paths).toEqual([{
      index: 0,
      nodeAliases: ["e0", "c0", "e1"],
      claimAliases: ["c0"],
    }]);
  });

  it("rejects a path whose edge direction or claim intent does not match the authorized graph", () => {
    const view = Object.freeze({
      schemaVersion: 1,
      kind: "hoid-narrative-knowledge-graph-view",
      nodes: Object.freeze([
        Object.freeze({ id: "e0", kind: "evidence" as const, evidenceKind: "character" as const, aliases: Object.freeze(["A"]), summary: "A", referencedAsEntity: true }),
        Object.freeze({ id: "c0", kind: "claim" as const, text: "Synthetic recommendation.", intent: "recommend" as const }),
        Object.freeze({ id: "e1", kind: "evidence" as const, evidenceKind: "character" as const, aliases: Object.freeze(["B"]), summary: "B", referencedAsEntity: true }),
      ]),
      edges: Object.freeze([
        Object.freeze({ id: "r0", from: "e0", to: "c0", relation: "supports-claim" as const }),
        Object.freeze({ id: "r1", from: "c0", to: "e1", relation: "references-entity" as const }),
      ]),
    });
    expect(createHoidTrustedNarrativeGraphProviderContext(view, [
      Object.freeze({ nodeAliases: Object.freeze(["e0", "c0", "e1"]), claimAliases: Object.freeze(["c0"]) }),
    ])).toBeNull();
  });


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
