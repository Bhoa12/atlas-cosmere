import { describe, expect, it } from "vitest";
import {
  validateHoidNarrativeKnowledgeGraphProviderView,
} from "./narrativeKnowledgeGraphQueryV2";

function evidence(id: string, referencedAsEntity = true) {
  return Object.freeze({
    id,
    kind: "evidence" as const,
    evidenceKind: "character" as const,
    aliases: Object.freeze(["Synthetic " + id]),
    summary: "Original synthetic evidence summary.",
    referencedAsEntity,
  });
}

function claim(id: string) {
  return Object.freeze({
    id,
    kind: "claim" as const,
    text: "Synthetic reviewed claim.",
    intent: "explain" as const,
    assertionKind: "relationship",
  });
}

function validView() {
  return Object.freeze({
    schemaVersion: 1,
    kind: "hoid-narrative-knowledge-graph-view",
    nodes: Object.freeze([
      evidence("e0"),
      evidence("e1"),
      claim("c0"),
    ]),
    edges: Object.freeze([
      Object.freeze({ id: "r0", from: "e0", to: "c0", relation: "supports-claim" }),
      Object.freeze({ id: "r1", from: "c0", to: "e1", relation: "references-entity" }),
    ]),
  });
}

describe("Hoid narrative graph provider-view contract", () => {
  it("accepts a well-formed bipartite graph with exact edge direction", () => {
    expect(validateHoidNarrativeKnowledgeGraphProviderView(validView())).toEqual({ status: "valid" });
  });

  it("rejects dangling edges instead of silently dropping them", () => {
    const view = validView();
    const invalid = Object.freeze({
      ...view,
      edges: Object.freeze([
        ...view.edges,
        Object.freeze({ id: "r2", from: "e99", to: "c0", relation: "supports-claim" }),
      ]),
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("rejects reversed evidence and claim edge direction", () => {
    const view = validView();
    const invalid = Object.freeze({
      ...view,
      edges: Object.freeze([
        Object.freeze({ id: "r0", from: "c0", to: "e0", relation: "supports-claim" }),
      ]),
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("rejects duplicate node aliases", () => {
    const view = validView();
    const invalid = Object.freeze({
      ...view,
      nodes: Object.freeze([
        ...view.nodes,
        evidence("e0"),
      ]),
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("rejects duplicate edges even when edge IDs differ", () => {
    const view = validView();
    const invalid = Object.freeze({
      ...view,
      edges: Object.freeze([
        ...view.edges,
        Object.freeze({ id: "r2", from: "e0", to: "c0", relation: "supports-claim" }),
      ]),
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("rejects unexpected provider-view fields", () => {
    const invalid = Object.freeze({
      ...validView(),
      hiddenClaimCount: 17,
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("rejects evidence that is not in the canonical knowledge-kind set", () => {
    const view = validView();
    const invalid = Object.freeze({
      ...view,
      nodes: Object.freeze([
        Object.freeze({ ...view.nodes[0], evidenceKind: "untrusted-kind" }),
        view.nodes[1],
        view.nodes[2],
      ]),
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(invalid)).toEqual({ status: "invalid" });
  });

  it("fails closed on proxy traps and accessor properties", () => {
    const accessor = Object.defineProperty({}, "schemaVersion", {
      enumerable: true,
      get: () => 1,
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(accessor)).toEqual({ status: "invalid" });

    const hostile = new Proxy(validView(), {
      ownKeys: () => { throw new Error("synthetic proxy failure"); },
    });
    expect(validateHoidNarrativeKnowledgeGraphProviderView(hostile)).toEqual({ status: "invalid" });
  });
});
