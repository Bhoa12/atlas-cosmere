import { describe, expect, it, vi } from "vitest";
import { createHoidReadingCursor } from "./readingManifest";
import { createHoidCursorBackedAdaptiveRecommendationScreenPort } from "./cursorBackedAdaptiveRecommendationScreenPort";

const NOW = "2026-11-30T06:00:00.000Z";

function makeCursorProgress(chapterNumber = 4, revision = 7) {
  const created = createHoidReadingCursor("twok", chapterNumber);
  if (created.status !== "ready") throw new Error("Synthetic cursor unavailable");
  return Object.freeze({
    schemaVersion: 2,
    revision,
    positions: Object.freeze([
      Object.freeze({ bookId: "twok", cursor: created.cursor, order: 0 }),
    ]),
    updatedAt: NOW,
  });
}

describe("Hoid cursor-backed adaptive recommendation screen port", () => {
  it("projects the existing cursor ledger into exact-unit resume recommendations", async () => {
    const progress = makeCursorProgress();
    const refreshCursorProgress = vi.fn(async () => progress);
    const port = createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress,
    });
    expect(port).not.toBeNull();
    if (!port) return;

    const result = await port.present();
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.display.resumeItems).toEqual([
      expect.objectContaining({
        workId: "twok",
        ordinal: 4,
        chapterNumber: 4,
        action: "resume-current-unit",
      }),
    ]);
    expect(result.display.crossWorkPath).toEqual({ status: "not-configured" });
    expect(refreshCursorProgress).toHaveBeenCalledTimes(2);
    port.dispose();
  });

  it("rejects a stale cursor snapshot when the durable revision changes between reads", async () => {
    const first = makeCursorProgress(4, 7);
    const second = makeCursorProgress(5, 8);
    const refreshCursorProgress = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const port = createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress,
    });
    if (!port) throw new Error("Adaptive port unavailable");

    expect(await port.present()).toEqual({
      status: "withheld",
      reason: "progress-changed",
    });
    expect(refreshCursorProgress).toHaveBeenCalledTimes(2);
    port.dispose();
  });

  it("fails closed when the cursor snapshot cannot be projected against a verified edition", async () => {
    const refreshCursorProgress = vi.fn(async () => ({
      schemaVersion: 2,
      revision: 1,
      positions: [{ bookId: "unknown-work", completed: true }],
      updatedAt: NOW,
    }));
    const port = createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress,
    });
    if (!port) throw new Error("Adaptive port unavailable");

    expect(await port.present()).toEqual({
      status: "withheld",
      reason: "invalid-progress",
    });
    expect(refreshCursorProgress).toHaveBeenCalledTimes(1);
    port.dispose();
  });

  it("maps storage read failures to a withheld recommendation result", async () => {
    const port = createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress: async () => { throw new Error("storage unavailable"); },
    });
    if (!port) throw new Error("Adaptive port unavailable");

    expect(await port.present()).toEqual({
      status: "withheld",
      reason: "progress-unavailable",
    });
    port.dispose();
  });

  it("reads preferences locally for each presentation without changing progress", async () => {
    const progress = makeCursorProgress();
    const readPreferences = vi.fn(async () => ({
      schemaVersion: 1,
      revision: 0,
      priorityWorkIds: [],
      deprioritizedWorkIds: [],
      maxItems: 5,
    }));
    const port = createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress: async () => progress,
      readPreferences,
    });
    if (!port) throw new Error("Adaptive port unavailable");

    const result = await port.present();
    expect(result.status).toBe("ready");
    expect(readPreferences).toHaveBeenCalledTimes(1);
    port.dispose();
  });

  it("rejects accessors without invoking them", () => {
    let calls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      refreshCursorProgress: {
        enumerable: true,
        get() {
          calls += 1;
          return async () => makeCursorProgress();
        },
      },
    });
    expect(createHoidCursorBackedAdaptiveRecommendationScreenPort(hostile)).toBeNull();
    expect(calls).toBe(0);
  });

  it("rejects unknown configuration keys", () => {
    expect(createHoidCursorBackedAdaptiveRecommendationScreenPort({
      refreshCursorProgress: async () => makeCursorProgress(),
      provider: "must-not-be-accepted",
    })).toBeNull();
  });
});
