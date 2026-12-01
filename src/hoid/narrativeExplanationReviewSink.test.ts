import { describe, expect, it, vi } from "vitest";
import { createHoidChapterReference } from "./chapterReference";
import type { HoidExactEvidenceAnswer } from "./exactUnitEvidenceRuntime";
import type { HoidTrustedPresentationPermit } from "./trustedExactUnitAnswerHost";
import {
  createHoidNarrativeExplanationReviewSink,
  isHoidNarrativeExplanationReviewSink,
} from "./narrativeExplanationReviewSink";
import type { HoidNarrativeExplanationDocument } from "./narrativeExplanationDocument";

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

function answer(): HoidExactEvidenceAnswer {
  const a = citation("evidence.a", 3);
  const b = citation("evidence.b", 3);
  const c = citation("evidence.c", 4);
  const segments = Object.freeze([
    Object.freeze({
      claimId: "claim.a",
      text: "Synthetic reviewed claim.",
      evidenceIds: Object.freeze(["evidence.a"]),
      sources: Object.freeze([a]),
      intent: "explain" as const,
      assertionKind: "relationship",
    }),
    Object.freeze({
      claimId: "claim.b",
      text: "Synthetic editorial interpretation.",
      evidenceIds: Object.freeze(["evidence.b"]),
      sources: Object.freeze([b]),
      intent: "explain" as const,
      assertionKind: "interpretation",
    }),
    Object.freeze({
      claimId: "claim.c",
      text: "Synthetic theory, not a confirmed fact.",
      evidenceIds: Object.freeze(["evidence.c"]),
      sources: Object.freeze([c]),
      intent: "explain" as const,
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
    layout: "grouped" as const,
  }) as unknown as HoidExactEvidenceAnswer;
}

function permit(): HoidTrustedPresentationPermit {
  return Object.freeze({
    registryRevision: 7,
    registryFingerprint: "a".repeat(64),
    progressRevision: 12,
    progressFingerprint: "b".repeat(64),
  });
}

function port(overrides: Partial<{
  present: (document: HoidNarrativeExplanationDocument, value: HoidTrustedPresentationPermit) => void;
  clear: (reason: string) => void;
}> = {}) {
  return {
    present: overrides.present ?? vi.fn(),
    clear: overrides.clear ?? vi.fn(),
  };
}

describe("Hoid narrative explanation review sink adapter", () => {
  it("adapts a trusted bridge sink to a structured document port", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    expect(created.status).toBe("ready");
    if (created.status !== "ready") return;

    expect(isHoidNarrativeExplanationReviewSink(created.sink)).toBe(true);
    created.sink.presentReviewOnly(answer(), permit());

    expect(target.present).toHaveBeenCalledTimes(1);
    const [document, receivedPermit] = vi.mocked(target.present).mock.calls[0];
    expect(document.kind).toBe("hoid-narrative-explanation-review-document");
    expect(document.mode).toBe("review-only");
    expect(document.productionActivation).toBe("not-activated");
    expect(document.text).toBe(answer().text);
    expect(receivedPermit).toEqual(permit());
  });

  it("preserves epistemic classes and exact chapter citations", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    created.sink.presentReviewOnly(answer(), permit());

    const document = vi.mocked(target.present).mock.calls[0][0];
    expect(document.sections).toEqual([
      { epistemicClass: "editorial-claim", segmentIndexes: [0] },
      { epistemicClass: "interpretation", segmentIndexes: [1] },
      { epistemicClass: "theory", segmentIndexes: [2] },
    ]);
    expect(document.citations).toEqual([
      { bookId: "tfe", chapterNumber: 3, ordinal: 3, labelAmbiguous: false },
      { bookId: "tfe", chapterNumber: 4, ordinal: 4, labelAmbiguous: false },
    ]);
  });

  it("does not expose evidence IDs, unit IDs, fingerprints or EPUB locators", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    created.sink.presentReviewOnly(answer(), permit());

    const serialized = JSON.stringify(vi.mocked(target.present).mock.calls[0][0]);
    for (const forbidden of [
      "evidence.a", "entity.a", "unitId", "identityFingerprint",
      "firstSafeAppearance", "unlock", "locatorId",
    ]) expect(serialized).not.toContain(forbidden);
  });

  it("rejects malformed permits and clears without presenting", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    expect(() => created.sink.presentReviewOnly(answer(), {
      ...permit(),
      progressFingerprint: "not-a-digest",
    } as HoidTrustedPresentationPermit)).toThrow("Trusted presentation permit is malformed");

    expect(target.present).not.toHaveBeenCalled();
    expect(target.clear).toHaveBeenCalledWith("invalid-prepared-answer");
  });

  it("rejects permits with unexpected fields", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    expect(() => created.sink.presentReviewOnly(answer(), {
      ...permit(),
      hiddenEvidenceIds: ["spoiler.evidence"],
    } as HoidTrustedPresentationPermit)).toThrow("Trusted presentation permit is malformed");

    expect(target.present).not.toHaveBeenCalled();
    expect(target.clear).toHaveBeenCalledWith("invalid-prepared-answer");
  });

  it("withholds malformed answers instead of presenting partial documents", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    const altered = { ...answer(), text: "Invented provider prose." };
    expect(() => created.sink.presentReviewOnly(altered as HoidExactEvidenceAnswer, permit()))
      .toThrow("Exact-unit answer cannot be formatted as a verified explanation");

    expect(target.present).not.toHaveBeenCalled();
    expect(target.clear).toHaveBeenCalledWith("answer-unavailable");
  });

  it("rejects accessor-backed port methods without invoking getters", () => {
    let invoked = false;
    const target = { clear: vi.fn() };
    Object.defineProperty(target, "present", {
      enumerable: true,
      get() {
        invoked = true;
        return vi.fn();
      },
    });

    expect(createHoidNarrativeExplanationReviewSink(target)).toEqual({
      status: "unavailable",
      reason: "invalid-port",
    });
    expect(invoked).toBe(false);
  });

  it("contains presentation failures, clears the view and rethrows to the trusted host", () => {
    const failure = new Error("Synthetic UI failure");
    const target = port({ present: () => { throw failure; } });
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");

    expect(() => created.sink.presentReviewOnly(answer(), permit())).toThrow(failure);
    expect(target.clear).toHaveBeenCalledWith("presentation-sink-failed");
  });

  it("forwards trusted-host invalidation reasons", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    created.sink.clear("progress-changed");
    expect(target.clear).toHaveBeenCalledWith("progress-changed");
  });

  it("does not accept a structurally forged sink as a branded adapter", () => {
    expect(isHoidNarrativeExplanationReviewSink(Object.freeze({
      presentReviewOnly: vi.fn(),
      clear: vi.fn(),
    }))).toBe(false);
  });

  it("accepts class-backed presentation ports without exposing their prototype", () => {
    class TestPort {
      readonly present = vi.fn();
      readonly clear = vi.fn();
    }
    const target = new TestPort();
    const created = createHoidNarrativeExplanationReviewSink(target);
    expect(created.status).toBe("ready");
    if (created.status !== "ready") return;
    created.sink.presentReviewOnly(answer(), permit());
    expect(target.present).toHaveBeenCalledTimes(1);
  });

  it("freezes the document before handing it to the UI", () => {
    const target = port();
    const created = createHoidNarrativeExplanationReviewSink(target);
    if (created.status !== "ready") throw new Error("Sink unavailable");
    created.sink.presentReviewOnly(answer(), permit());
    const document = vi.mocked(target.present).mock.calls[0][0];
    expect(Object.isFrozen(document)).toBe(true);
    expect(Object.isFrozen(document.segments)).toBe(true);
    expect(Object.isFrozen(document.citations)).toBe(true);
    expect(document.productionWritePerformed).toBe(false);
  });
});
