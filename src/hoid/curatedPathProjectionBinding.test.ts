import { describe, expect, it } from "vitest";
import {
  createHoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenPort,
} from "./trustedCuratedPathRecommendationScreenPort";
import {
  createHoidCuratedPathProjectionBinding,
  isHoidCuratedPathProjectionBindingCurrent,
} from "./curatedPathProjectionBinding";

const REPOSITORY = "Bhoa12/atlas-cosmere";
const scope = Object.freeze({ revision: 12, fingerprint: "a".repeat(64) });

function trustedPort(): HoidTrustedCuratedPathRecommendationScreenPort {
  const port = createHoidTrustedCuratedPathRecommendationScreenPort(Object.freeze({
    loadValidationInput: async () => null,
    trustedHostBootstrapPort: Object.freeze({ readPinnedConfiguration: async () => null }),
    revisionStore: Object.freeze({ readMinimumRevision: async () => 1 }),
    repositoryFullName: REPOSITORY,
    clock: Object.freeze({ now: () => "2026-11-28T16:00:00.000Z" }),
  }));
  if (!port) throw new Error("Trusted test port could not be created");
  return port;
}

describe("Hoid curated-path projection binding", () => {
  it("binds a projection to the exact trusted port, progress and request generation", () => {
    const port = trustedPort();
    const binding = createHoidCuratedPathProjectionBinding({
      port,
      progressScope: scope,
      generation: 4,
    });
    expect(binding).not.toBeNull();
    expect(isHoidCuratedPathProjectionBindingCurrent(binding, port, scope, 4)).toBe(true);
    port.dispose();
  });

  it("rejects a different trusted port even when progress and generation match", () => {
    const first = trustedPort();
    const second = trustedPort();
    const binding = createHoidCuratedPathProjectionBinding({
      port: first,
      progressScope: scope,
      generation: 4,
    });
    expect(isHoidCuratedPathProjectionBindingCurrent(binding, second, scope, 4)).toBe(false);
    first.dispose();
    second.dispose();
  });

  it("rejects stale revisions and fingerprints", () => {
    const port = trustedPort();
    const binding = createHoidCuratedPathProjectionBinding({
      port,
      progressScope: scope,
      generation: 4,
    });
    expect(isHoidCuratedPathProjectionBindingCurrent(
      binding,
      port,
      { revision: 13, fingerprint: scope.fingerprint },
      4,
    )).toBe(false);
    expect(isHoidCuratedPathProjectionBindingCurrent(
      binding,
      port,
      { revision: 12, fingerprint: "b".repeat(64) },
      4,
    )).toBe(false);
    port.dispose();
  });

  it("rejects a superseded request generation", () => {
    const port = trustedPort();
    const binding = createHoidCuratedPathProjectionBinding({
      port,
      progressScope: scope,
      generation: 4,
    });
    expect(isHoidCuratedPathProjectionBindingCurrent(binding, port, scope, 5)).toBe(false);
    port.dispose();
  });

  it("rejects structurally compatible but unbranded ports and restored bindings", () => {
    const fakePort = Object.freeze({ present: async () => ({ status: "ready" }), dispose: () => {} });
    expect(createHoidCuratedPathProjectionBinding({
      port: fakePort,
      progressScope: scope,
      generation: 4,
    })).toBeNull();

    const port = trustedPort();
    const binding = createHoidCuratedPathProjectionBinding({
      port,
      progressScope: scope,
      generation: 4,
    });
    expect(isHoidCuratedPathProjectionBindingCurrent(
      JSON.parse(JSON.stringify(binding)),
      port,
      scope,
      4,
    )).toBe(false);
    port.dispose();
  });

  it("rejects malformed, mutable or accessor-backed binding inputs without invoking getters", () => {
    const port = trustedPort();
    expect(createHoidCuratedPathProjectionBinding({
      port,
      progressScope: { revision: 12, fingerprint: "not-a-digest" },
      generation: 4,
    })).toBeNull();
    expect(createHoidCuratedPathProjectionBinding({
      port,
      progressScope: scope,
      generation: 0,
    })).toBeNull();

    let getterCalls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      port: { enumerable: true, value: port },
      progressScope: {
        enumerable: true,
        get() {
          getterCalls += 1;
          return scope;
        },
      },
      generation: { enumerable: true, value: 4 },
    });
    expect(createHoidCuratedPathProjectionBinding(hostile)).toBeNull();
    expect(getterCalls).toBe(0);
    port.dispose();
  });
});
