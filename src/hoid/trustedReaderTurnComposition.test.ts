import { describe, expect, it, vi } from "vitest";
import { createHoidChapterReference } from "./chapterReference";
import type { HoidExactEvidenceAnswer } from "./exactUnitEvidenceRuntime";
import { sha256Hex } from "./sha256";
import {
  createHoidTrustedAdaptiveReadingRecommendationScreenPort,
} from "./trustedAdaptiveReadingRecommendationScreenPort";
import {
  emptyHoidUnitProgressSnapshot,
  type HoidUnitProgressSnapshot,
} from "./unitProgressLedger";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import {
  createHoidTrustedReaderTurnComposition,
  isHoidTrustedReaderTurnComposition,
  type HoidTrustedReaderTurnReviewDocument,
} from "./trustedReaderTurnComposition";
import type { HoidTrustedPresentationPermit } from "./trustedExactUnitAnswerHost";

const NOW = "2026-11-30T06:00:00.000Z";

function makeProgress(bookId = "twok", chapterNumber = 4, revision = 7): HoidUnitProgressSnapshot {
  const cursor = createHoidUnitProgressCursor(bookId, { chapterNumber });
  if (cursor.status !== "ready") throw new Error("Synthetic progress cursor unavailable");
  return Object.freeze({
    schemaVersion: 3,
    revision,
    positions: Object.freeze([
      Object.freeze({ bookId, cursor: cursor.cursor, order: 0 }),
    ]),
    updatedAt: NOW,
  });
}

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

function makeUi(overrides: Partial<{
  present: (turnId: string, document: HoidTrustedReaderTurnReviewDocument) => void;
  clear: (turnId: string, reason: string) => void;
}> = {}) {
  return {
    present: overrides.present ?? vi.fn(),
    clear: overrides.clear ?? vi.fn(),
  };
}

function createComposition(
  progress: HoidUnitProgressSnapshot,
  ui = makeUi(),
) {
  const recommendationPort = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
    readProgress: async () => progress,
  });
  if (!recommendationPort) throw new Error("Synthetic recommendation port unavailable");
  const created = createHoidTrustedReaderTurnComposition({
    recommendationPort,
    presentationPort: ui,
  });
  if (created.status !== "ready") throw new Error("Synthetic turn composition unavailable");
  return { composition: created.composition, recommendationPort, ui };
}

function permitFor(
  progress: HoidUnitProgressSnapshot,
  overrides: Partial<HoidTrustedPresentationPermit> = {},
): HoidTrustedPresentationPermit {
  return Object.freeze({
    registryRevision: 7,
    registryFingerprint: "a".repeat(64),
    progressRevision: progress.revision,
    progressFingerprint: sha256Hex(JSON.stringify(progress)),
    ...overrides,
  });
}

describe("Hoid trusted reader-turn composition", () => {
  it("composes an explanation and recommendations only when the host permit matches the same progress snapshot", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    expect(isHoidTrustedReaderTurnComposition(composition)).toBe(true);

    const prepared = await composition.prepare();
    expect(prepared.status).toBe("ready");
    if (prepared.status !== "ready") return;
    expect(prepared.recommendationStatus).toBe("ready");

    prepared.sink.presentReviewOnly(answer(), permitFor(progress));
    expect(ui.present).toHaveBeenCalledTimes(1);
    const [turnId, document] = vi.mocked(ui.present).mock.calls[0];
    expect(turnId).toBe(prepared.turnId);
    expect(document.kind).toBe("hoid-trusted-reader-turn-review-document");
    expect(document.mode).toBe("review-only");
    expect(document.productionActivation).toBe("not-activated");
    expect(document.explanation.text).toBe(answer().text);
    expect(document.recommendations.resumeItems).toEqual([
      expect.objectContaining({
        workId: "twok",
        ordinal: 4,
        chapterNumber: 4,
        action: "resume-current-unit",
      }),
    ]);
  });

  it("does not expose progress fingerprints, trust permits, evidence IDs or EPUB locators to the UI", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");
    prepared.sink.presentReviewOnly(answer(), permitFor(progress));

    const serialized = JSON.stringify(vi.mocked(ui.present).mock.calls[0][1]);
    for (const forbidden of [
      "progressFingerprint",
      "registryFingerprint",
      "progressRevision",
      "registryRevision",
      "evidence.a",
      "entity.a",
      "unitId",
      "locatorId",
      "firstSafeAppearance",
    ]) expect(serialized).not.toContain(forbidden);
  });

  it("withholds presentation when the answer host reports a different progress fingerprint", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");

    expect(() => prepared.sink.presentReviewOnly(answer(), permitFor(progress, {
      progressFingerprint: "b".repeat(64),
    }))).toThrow();
    expect(ui.present).not.toHaveBeenCalled();
    expect(ui.clear).toHaveBeenCalledWith(prepared.turnId, "progress-changed");
  });

  it("withholds presentation when the answer host reports a different progress revision", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");

    expect(() => prepared.sink.presentReviewOnly(answer(), permitFor(progress, {
      progressRevision: progress.revision + 1,
    }))).toThrow();
    expect(ui.present).not.toHaveBeenCalled();
    expect(ui.clear).toHaveBeenCalledWith(prepared.turnId, "progress-changed");
  });

  it("rejects a stale sink after a newer preparation supersedes it", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    const first = await composition.prepare();
    const second = await composition.prepare();
    if (first.status !== "ready" || second.status !== "ready") {
      throw new Error("Synthetic preparations unavailable");
    }

    expect(() => first.sink.presentReviewOnly(answer(), permitFor(progress))).toThrow();
    expect(ui.present).not.toHaveBeenCalled();
    expect(ui.clear).toHaveBeenCalledWith(first.turnId, "context-reset");
  });

  it("forwards exact-unit host invalidation to the matching turn only", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");
    prepared.sink.presentReviewOnly(answer(), permitFor(progress));

    prepared.sink.clear("progress-changed");
    expect(ui.clear).toHaveBeenCalledWith(prepared.turnId, "progress-changed");
  });

  it("clears every active turn and disposes the recommendation port", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition, recommendationPort } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");
    prepared.sink.presentReviewOnly(answer(), permitFor(progress));

    composition.dispose();
    expect(ui.clear).toHaveBeenCalledWith(prepared.turnId, "context-reset");
    expect(await recommendationPort.present()).toEqual({
      status: "withheld",
      reason: "port-disposed",
    });
    expect(await composition.prepare()).toMatchObject({
      status: "withheld",
      reason: "disposed",
    });
  });

  it("withholds the complete turn when recommendation progress changes during preparation", async () => {
    const first = makeProgress("twok", 4, 7);
    const second = makeProgress("twok", 5, 8);
    const readProgress = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const recommendationPort = createHoidTrustedAdaptiveReadingRecommendationScreenPort({ readProgress });
    if (!recommendationPort) throw new Error("Synthetic recommendation port unavailable");
    const ui = makeUi();
    const created = createHoidTrustedReaderTurnComposition({
      recommendationPort,
      presentationPort: ui,
    });
    if (created.status !== "ready") throw new Error("Synthetic turn composition unavailable");

    expect(await created.composition.prepare()).toMatchObject({
      status: "withheld",
      reason: "progress-changed",
    });
    expect(ui.present).not.toHaveBeenCalled();
  });

  it("accepts an empty recommendation projection without inventing a next work", async () => {
    const progress = emptyHoidUnitProgressSnapshot();
    const { composition, ui } = createComposition(progress);
    const prepared = await composition.prepare();
    expect(prepared.status).toBe("ready");
    if (prepared.status !== "ready") return;
    expect(prepared.recommendationStatus).toBe("empty");

    prepared.sink.presentReviewOnly(answer(), permitFor(progress));
    const document = vi.mocked(ui.present).mock.calls[0][1];
    expect(document.recommendations.resumeItems).toEqual([]);
    expect(document.recommendations.nextWorkItems).toEqual([]);
  });

  it("rejects an unbranded recommendation port", () => {
    const fakePort = Object.freeze({
      present: async () => ({ status: "ready", display: Object.freeze({}) }),
      dispose: vi.fn(),
    });
    expect(createHoidTrustedReaderTurnComposition({
      recommendationPort: fakePort,
      presentationPort: makeUi(),
    })).toEqual({ status: "unavailable", reason: "invalid-config" });
  });

  it("rejects accessor-backed UI methods without invoking their getters", () => {
    let getterCalls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      present: {
        enumerable: true,
        get() {
          getterCalls += 1;
          return vi.fn();
        },
      },
      clear: { enumerable: true, value: vi.fn() },
    });
    const progress = makeProgress();
    const recommendationPort = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
    });
    if (!recommendationPort) throw new Error("Synthetic recommendation port unavailable");

    expect(createHoidTrustedReaderTurnComposition({
      recommendationPort,
      presentationPort: hostile,
    })).toEqual({ status: "unavailable", reason: "invalid-config" });
    expect(getterCalls).toBe(0);
  });

  it("clears and propagates a synchronous UI renderer failure", async () => {
    const progress = makeProgress();
    const failure = new Error("Synthetic UI failure");
    const ui = makeUi({ present: () => { throw failure; } });
    const { composition } = createComposition(progress, ui);
    const prepared = await composition.prepare();
    if (prepared.status !== "ready") throw new Error("Preparation unavailable");

    expect(() => prepared.sink.presentReviewOnly(answer(), permitFor(progress))).toThrow(failure);
    expect(ui.clear).toHaveBeenCalledWith(prepared.turnId, "presentation-sink-failed");
  });

  it("rejects a caller-built display-shaped object by requiring the branded recommendation port", () => {
    expect(createHoidTrustedReaderTurnComposition({
      recommendationPort: Object.freeze({
        present: async () => ({
          status: "ready",
          display: Object.freeze({
            schemaVersion: 1,
            kind: "adaptive-reading-recommendation-screen",
            status: "ready",
            resumeItems: [],
            nextWorkItems: [],
            crossWorkPath: { status: "not-configured" },
          }),
        }),
        dispose: () => {},
      }),
      presentationPort: makeUi(),
    }).status).toBe("unavailable");
  });

  it("withholds immediately when the caller's signal is already aborted", async () => {
    const progress = makeProgress();
    const ui = makeUi();
    const { composition, recommendationPort } = createComposition(progress, ui);
    const controller = new AbortController();
    controller.abort();

    expect(await composition.prepare(controller.signal)).toMatchObject({
      status: "withheld",
      reason: "cancelled",
    });
    expect(await recommendationPort.present(controller.signal)).toMatchObject({
      status: "withheld",
      reason: "cancelled",
    });
    expect(ui.present).not.toHaveBeenCalled();
  });

  it("prevents concurrent recommendation preparations from sharing a mutable turn slot", async () => {
    const progress = makeProgress();
    let release!: (value: unknown) => void;
    const delayed = new Promise<unknown>(resolve => { release = resolve; });
    const readProgress = vi.fn()
      .mockImplementationOnce(() => delayed)
      .mockResolvedValue(progress);
    const recommendationPort = createHoidTrustedAdaptiveReadingRecommendationScreenPort({ readProgress });
    if (!recommendationPort) throw new Error("Synthetic recommendation port unavailable");
    const created = createHoidTrustedReaderTurnComposition({
      recommendationPort,
      presentationPort: makeUi(),
    });
    if (created.status !== "ready") throw new Error("Synthetic turn composition unavailable");

    const first = created.composition.prepare();
    expect(await created.composition.prepare()).toMatchObject({
      status: "withheld",
      reason: "preparation-in-progress",
    });
    release(progress);
    expect((await first).status).toBe("ready");
  });
});
