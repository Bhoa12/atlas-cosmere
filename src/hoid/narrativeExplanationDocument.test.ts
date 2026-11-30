import { describe, expect, it } from "vitest";
import { createHoidChapterReference } from "./chapterReference";
import { buildHoidNarrativeExplanationReviewDocument } from "./narrativeExplanationDocument";

function reference(chapterNumber: number) {
  const result = createHoidChapterReference("tfe", { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic chapter reference unavailable");
  return result.reference;
}

function citation(evidenceId: string, chapterNumber: number) {
  const source = reference(chapterNumber);
  return Object.freeze({
    evidenceId,
    source,
    firstSafeAppearance: source,
    unlock: source,
  });
}

function answer() {
  const a = citation("evidence.a", 3);
  const b = citation("evidence.b", 3);
  const c = citation("evidence.c", 4);
  const segments = Object.freeze([
    Object.freeze({
      claimId: "claim.a",
      text: "Synthetic reviewed claim.",
      evidenceIds: Object.freeze(["evidence.a"]),
      sources: Object.freeze([a]),
      intent: "explain",
      assertionKind: "relationship",
    }),
    Object.freeze({
      claimId: "claim.b",
      text: "Synthetic editorial interpretation.",
      evidenceIds: Object.freeze(["evidence.b"]),
      sources: Object.freeze([b]),
      intent: "explain",
      assertionKind: "interpretation",
    }),
    Object.freeze({
      claimId: "claim.c",
      text: "Synthetic theory, not a confirmed fact.",
      evidenceIds: Object.freeze(["evidence.c"]),
      sources: Object.freeze([c]),
      intent: "explain",
      assertionKind: "theory",
    }),
  ]);
  return Object.freeze({
    text: segments.map(segment => segment.text).join("\n\n"),
    claimIds: Object.freeze(["claim.a", "claim.b", "claim.c"]),
    evidenceIds: Object.freeze(["evidence.a", "evidence.b", "evidence.c"]),
    entityIds: Object.freeze(["entity.a", "entity.b"]),
    sources: Object.freeze([a, b, c]),
    segments,
    layout: "grouped",
  });
}

describe("Hoid narrative explanation review document", () => {
  it("keeps claims, interpretations and theories explicitly distinct", () => {
    const result = buildHoidNarrativeExplanationReviewDocument(answer());
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.document.sections).toEqual([
      { epistemicClass: "editorial-claim", segmentIndexes: [0] },
      { epistemicClass: "interpretation", segmentIndexes: [1] },
      { epistemicClass: "theory", segmentIndexes: [2] },
    ]);
    expect(result.document.counts).toEqual({
      editorialClaims: 1,
      interpretations: 1,
      theories: 1,
      unclassified: 0,
      citations: 2,
    });
  });

  it("deduplicates citations by exact chapter identity and preserves chapter order", () => {
    const result = buildHoidNarrativeExplanationReviewDocument(answer());
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.document.citations).toEqual([
      { bookId: "tfe", chapterNumber: 3, ordinal: 3, labelAmbiguous: false },
      { bookId: "tfe", chapterNumber: 4, ordinal: 4, labelAmbiguous: false },
    ]);
    expect(result.document.segments.map(segment => segment.citationIndexes)).toEqual([[0], [0], [1]]);
  });

  it("does not expose evidence IDs, unit IDs, fingerprints, unlock references or EPUB locators", () => {
    const result = buildHoidNarrativeExplanationReviewDocument(answer());
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result.document);
    expect(serialized).not.toContain("evidence.a");
    expect(serialized).not.toContain("unitId");
    expect(serialized).not.toContain("identityFingerprint");
    expect(serialized).not.toContain("firstSafeAppearance");
    expect(serialized).not.toContain("unlock");
    expect(serialized).not.toContain("locatorId");
  });

  it("rejects a claim whose source evidence is missing from its segment", () => {
    const value = answer() as Record<string, unknown>;
    const segments = [...(value.segments as readonly Record<string, unknown>[])];
    segments[0] = { ...segments[0], sources: [] };
    const result = buildHoidNarrativeExplanationReviewDocument({ ...value, segments });
    expect(result).toEqual({ status: "unavailable", reason: "invalid-segment" });
  });

  it("rejects text that differs from the canonical reviewed segments", () => {
    const result = buildHoidNarrativeExplanationReviewDocument({
      ...answer(),
      text: "Invented provider prose.",
    });
    expect(result).toEqual({ status: "unavailable", reason: "text-mismatch" });
  });

  it("rejects stale chapter references rather than rendering a guessed citation", () => {
    const value = answer() as Record<string, unknown>;
    const sources = [...(value.sources as readonly Record<string, unknown>[])];
    sources[0] = {
      ...sources[0],
      source: { ...(sources[0].source as Record<string, unknown>), chapterNumber: 999 },
    };
    const result = buildHoidNarrativeExplanationReviewDocument({ ...value, sources });
    expect(result).toEqual({ status: "unavailable", reason: "invalid-citation" });
  });

  it("rejects accessor-backed answer fields without invoking getters", () => {
    const value = { ...answer() } as Record<string, unknown>;
    let invoked = false;
    Object.defineProperty(value, "text", {
      enumerable: true,
      configurable: true,
      get() {
        invoked = true;
        return "Synthetic text";
      },
    });
    expect(buildHoidNarrativeExplanationReviewDocument(value)).toEqual({
      status: "unavailable",
      reason: "invalid-answer",
    });
    expect(invoked).toBe(false);
  });

  it("marks assertions without an epistemic classification as unclassified", () => {
    const value = answer() as Record<string, unknown>;
    const segments = [...(value.segments as readonly Record<string, unknown>[])];
    const { assertionKind: _ignored, ...unclassified } = segments[0];
    segments[0] = unclassified;
    const result = buildHoidNarrativeExplanationReviewDocument({ ...value, segments });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.document.segments[0].epistemicClass).toBe("unclassified");
    expect(result.document.counts.unclassified).toBe(1);
  });
});
