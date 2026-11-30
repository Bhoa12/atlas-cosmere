import { describe, expect, it, vi } from "vitest";
import {
  createHoidTrustedAdaptiveReadingRecommendationScreenPort,
  isHoidAdaptiveReadingRecommendationDisplayProjection,
  isHoidAdaptiveReadingRecommendationDisplayProjectionForProgress,
  isHoidTrustedAdaptiveReadingRecommendationScreenPort,
} from "./trustedAdaptiveReadingRecommendationScreenPort";
import {
  createHoidTrustedCuratedPathRecommendationScreenPort,
  isHoidTrustedCuratedPathRecommendationScreenPort,
} from "./trustedCuratedPathRecommendationScreenPort";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { emptyHoidUnitProgressSnapshot, type HoidUnitProgressSnapshot } from "./unitProgressLedger";

const REPOSITORY = "Bhoa12/atlas-cosmere";
const NOW = "2026-11-30T06:00:00.000Z";

function makeProgress(bookId = "twok", chapterNumber = 4): HoidUnitProgressSnapshot {
  const cursor = createHoidUnitProgressCursor(bookId, { chapterNumber });
  if (cursor.status !== "ready") throw new Error("Synthetic progress cursor unavailable");
  return Object.freeze({
    schemaVersion: 3,
    revision: 7,
    positions: Object.freeze([
      Object.freeze({ bookId, cursor: cursor.cursor, order: 0 }),
    ]),
    updatedAt: NOW,
  });
}

function pinnedConfiguration() {
  return Object.freeze({
    schemaVersion: 1,
    configurationId: "hoid-adaptive-screen-test",
    trustDomainId: "hoid-routes",
    rootKey: Object.freeze({ keyId: "route-root", publicKeyHex: "a".repeat(64) }),
    minimumRegistryRevision: 1,
    allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    provisionedAt: "2026-11-30T05:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
  });
}

function unavailableCuratedPathPort() {
  const port = createHoidTrustedCuratedPathRecommendationScreenPort(Object.freeze({
    loadValidationInput: async () => Object.freeze({
      plan: null,
      catalogue: null,
      progressSnapshot: null,
      attestations: Object.freeze([]),
      registry: null,
      verifier: Object.freeze({ verify: async () => false }),
      evidencePackages: Object.freeze([]),
      evidenceContext: Object.freeze({ schemaVersion: 1, repositoryFullName: REPOSITORY }),
    }),
    trustedHostBootstrapPort: Object.freeze({
      readPinnedConfiguration: async () => pinnedConfiguration(),
    }),
    revisionStore: Object.freeze({
      readMinimumRevision: async () => 1,
    }),
    repositoryFullName: REPOSITORY,
    clock: Object.freeze({ now: () => NOW }),
  }));
  if (!port) throw new Error("Synthetic curated-path screen port unavailable");
  return port;
}

describe("Hoid trusted adaptive reading recommendation screen port", () => {
  it("returns only the exact open unit when no curated route port is configured", async () => {
    const progress = makeProgress();
    const readProgress = vi.fn(async () => progress);
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({ readProgress });
    expect(port).not.toBeNull();
    if (!port) return;

    expect(isHoidTrustedAdaptiveReadingRecommendationScreenPort(port)).toBe(true);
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
    expect(result.display.nextWorkItems).toEqual([]);
    expect(result.display.crossWorkPath).toEqual({ status: "not-configured" });
    expect(readProgress).toHaveBeenCalledTimes(2);
    expect(isHoidAdaptiveReadingRecommendationDisplayProjection(result.display)).toBe(true);
    expect(isHoidAdaptiveReadingRecommendationDisplayProjectionForProgress(result.display, progress)).toBe(true);
    port.dispose();
  });

  it("preserves safe resume suggestions when the trusted route port withholds cross-work paths", async () => {
    const progress = makeProgress();
    const routePort = unavailableCuratedPathPort();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
      curatedPathPort: routePort,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");

    const result = await port.present();
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.display.resumeItems).toHaveLength(1);
    expect(result.display.nextWorkItems).toEqual([]);
    expect(result.display.crossWorkPath).toEqual({
      status: "withheld",
      reason: "plan-revalidation-failed",
    });
    routePort.dispose();
    port.dispose();
  });

  it("withholds the complete projection if progress changes while route material is loading", async () => {
    const first = makeProgress("twok", 4);
    const second = Object.freeze({
      ...makeProgress("twok", 5),
      revision: 8,
    });
    const readProgress = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const routePort = unavailableCuratedPathPort();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress,
      curatedPathPort: routePort,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");

    expect(await port.present()).toEqual({
      status: "withheld",
      reason: "progress-changed",
    });
    expect(readProgress).toHaveBeenCalledTimes(2);
    routePort.dispose();
    port.dispose();
  });

  it("rejects invalid progress before invoking the curated route port", async () => {
    const routePort = unavailableCuratedPathPort();
    const readProgress = vi.fn(async () => ({
      schemaVersion: 3,
      revision: 1,
      positions: [{ bookId: "not-a-catalogue-work", completed: true }],
      updatedAt: NOW,
    }));
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress,
      curatedPathPort: routePort,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");

    expect(await port.present()).toEqual({
      status: "withheld",
      reason: "invalid-progress",
    });
    expect(readProgress).toHaveBeenCalledTimes(1);
    routePort.dispose();
    port.dispose();
  });

  it("does not read progress when already aborted", async () => {
    const readProgress = vi.fn(async () => makeProgress());
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({ readProgress });
    if (!port) throw new Error("Adaptive screen port unavailable");
    const controller = new AbortController();
    controller.abort();

    expect(await port.present(controller.signal)).toEqual({
      status: "withheld",
      reason: "cancelled",
    });
    expect(readProgress).not.toHaveBeenCalled();
    port.dispose();
  });

  it("rejects an unbranded route port instead of trusting a matching shape", () => {
    const fakeRoutePort = Object.freeze({
      present: async () => ({ status: "ready", items: [] }),
      dispose: () => {},
    });
    expect(createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => makeProgress(),
      curatedPathPort: fakeRoutePort,
    })).toBeNull();
  });

  it("rejects accessors in configuration without invoking them", () => {
    let calls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      readProgress: {
        enumerable: true,
        get() {
          calls += 1;
          return async () => makeProgress();
        },
      },
    });
    expect(createHoidTrustedAdaptiveReadingRecommendationScreenPort(hostile)).toBeNull();
    expect(calls).toBe(0);
  });

  it("invalidates an in-flight presentation when a newer request starts", async () => {
    let resolveFirst: ((value: unknown) => void) | null = null;
    const firstRead = new Promise<unknown>(resolve => { resolveFirst = resolve; });
    const readProgress = vi.fn()
      .mockImplementationOnce(() => firstRead)
      .mockResolvedValue(makeProgress());
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({ readProgress });
    if (!port) throw new Error("Adaptive screen port unavailable");

    const first = port.present();
    const second = await port.present();
    expect(second.status).toBe("ready");
    if (second.status !== "ready") return;
    expect(second.display.resumeItems).toHaveLength(1);
    resolveFirst?.(makeProgress());
    expect(await first).toEqual({ status: "withheld", reason: "cancelled" });
    port.dispose();
  });

  it("does not expose progress fingerprints, signatures, evidence or locators in display data", async () => {
    const progress = makeProgress();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");
    const result = await port.present();
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result.display);
    expect(serialized).not.toContain("progressFingerprint");
    expect(serialized).not.toContain("signatureHex");
    expect(serialized).not.toContain("evidenceId");
    expect(serialized).not.toContain("locatorId");
    expect(serialized).not.toContain("navigationSha256");
    port.dispose();
  });

  it("returns an empty result for empty progress without a verified route", async () => {
    const progress = emptyHoidUnitProgressSnapshot();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");
    const result = await port.present();
    expect(result.status).toBe("empty");
    if (result.status !== "empty") return;
    expect(result.display.resumeItems).toEqual([]);
    expect(result.display.nextWorkItems).toEqual([]);
    expect(result.display.reason).toBe("no-active-work-and-no-approved-path");
    port.dispose();
  });

  it("rejects a display projection after progress changes and rejects structural forgeries", async () => {
    const progress = makeProgress();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => progress,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");
    const result = await port.present();
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(isHoidAdaptiveReadingRecommendationDisplayProjectionForProgress(
      result.display,
      makeProgress("twok", 5),
    )).toBe(false);
    expect(isHoidAdaptiveReadingRecommendationDisplayProjection({
      ...result.display,
    })).toBe(false);
    port.dispose();
  });

  it("does not dispose the independently owned curated route port", async () => {
    const routePort = unavailableCuratedPathPort();
    const port = createHoidTrustedAdaptiveReadingRecommendationScreenPort({
      readProgress: async () => makeProgress(),
      curatedPathPort: routePort,
    });
    if (!port) throw new Error("Adaptive screen port unavailable");
    port.dispose();
    expect(isHoidTrustedCuratedPathRecommendationScreenPort(routePort)).toBe(true);
    expect((await routePort.present()).status).toBe("withheld");
    routePort.dispose();
  });
});
