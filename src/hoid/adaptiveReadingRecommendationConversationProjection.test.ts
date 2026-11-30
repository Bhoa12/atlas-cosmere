import { describe, expect, it } from "vitest";
import { emptyHoidUnitProgressSnapshot } from "./unitProgressLedger";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { createHoidTrustedAdaptiveReadingRecommendationScreenPort } from "./trustedAdaptiveReadingRecommendationScreenPort";
import { projectHoidAdaptiveReadingRecommendationsForConversation } from "./adaptiveReadingRecommendationConversationProjection";

const NOW = "2026-11-30T06:00:00.000Z";

function makeProgress(chapterNumber = 4) {
  const cursor = createHoidUnitProgressCursor("twok", { chapterNumber });
  if (cursor.status !== "ready") throw new Error("Synthetic unit cursor unavailable");
  return Object.freeze({
    schemaVersion: 3,
    revision: 7,
    positions: Object.freeze([
      Object.freeze({ bookId: "twok", cursor: cursor.cursor, order: 0 }),
    ]),
    updatedAt: NOW,
  });
}

describe("Hoid adaptive recommendation conversation projection", () => {
  it("formats exact-unit resume suggestions and explicitly refuses to infer cross-work order", async () => {
    const progress = makeProgress();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");

    const result = await port.present();
    const projection = projectHoidAdaptiveReadingRecommendationsForConversation(result);
    expect(projection.status).toBe("available");
    expect(projection.message).toContain("capítulo 4");
    expect(projection.message).toContain("No hay itinerarios interobra verificados");
    expect(projection.message).not.toContain("progressFingerprint");
    expect(projection.message).not.toContain("locatorId");
    port.dispose();
  });

  it("returns an explicit empty-state explanation for a reader with no active work", async () => {
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => emptyHoidUnitProgressSnapshot(),
    });
    if (!port) throw new Error("Adaptive screen port unavailable");

    const result = await port.present();
    const projection = projectHoidAdaptiveReadingRecommendationsForConversation(result);
    expect(projection).toEqual({
      status: "empty",
      message: "No hay obras en curso ni rutas interobra verificadas disponibles. No inventaré una secuencia de lectura.",
    });
    port.dispose();
  });

  it("withholds a result when progress changes during preparation", () => {
    const projection = projectHoidAdaptiveReadingRecommendationsForConversation({
      status: "withheld",
      reason: "progress-changed",
    });
    expect(projection.status).toBe("withheld");
    expect(projection.message).toContain("Tu progreso cambió");
  });

  it("withholds invalid or unavailable progress", () => {
    const projection = projectHoidAdaptiveReadingRecommendationsForConversation({
      status: "withheld",
      reason: "invalid-progress",
    });
    expect(projection.status).toBe("withheld");
    expect(projection.message).toContain("No puedo verificar el progreso actual");
  });

  it("rejects a structurally forged display projection", () => {
    const projection = projectHoidAdaptiveReadingRecommendationsForConversation({
      status: "ready",
      display: {
        schemaVersion: 1,
        kind: "adaptive-reading-recommendation-screen",
        status: "ready",
        resumeItems: [],
        nextWorkItems: [],
        crossWorkPath: { status: "ready" },
      },
    });
    expect(projection.status).toBe("withheld");
  });

  it("rejects malformed recommendation items even when the outer input is an object", () => {
    const portResult = {
      status: "ready",
      display: {
        schemaVersion: 1,
        kind: "adaptive-reading-recommendation-screen",
        status: "ready",
        resumeItems: [{ workTitle: "Injected title" }],
        nextWorkItems: [],
        crossWorkPath: { status: "not-configured" },
      },
    };
    expect(projectHoidAdaptiveReadingRecommendationsForConversation(portResult).status)
      .toBe("withheld");
  });
});
