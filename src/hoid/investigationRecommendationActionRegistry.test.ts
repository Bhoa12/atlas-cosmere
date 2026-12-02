import { describe, expect, it } from "vitest";
import { createHoidRecommendationActionRegistry } from "./investigationRecommendationActionRegistry";

const snapshot = {
  subjectFingerprint: "subject-1",
  progressRevision: 7,
  scopeFingerprint: "scope-1",
  editorialRevision: "editorial-3",
  navigationManifestRevision: "manifest-2",
};
const action = {
  kind: "open-verified-location" as const,
  editionId: "edition-1",
  locatorId: "loc-8",
  unitOrdinal: 8,
};

describe("Hoid recommendation action registry", () => {
  it("authorizes a matching live snapshot once, then rejects replay", () => {
    const registry = createHoidRecommendationActionRegistry(() => "a".repeat(64));
    const handle = registry.issue(snapshot, action);
    expect(handle).not.toBeNull();
    expect(registry.resolveAndConsume(handle, () => snapshot)).toEqual({ status: "authorized", action });
    expect(registry.resolveAndConsume(handle, () => snapshot)).toEqual({ status: "rejected", reason: "unknown-handle" });
  });

  it.each([
    ["subjectFingerprint", "other-subject"],
    ["progressRevision", 8],
    ["scopeFingerprint", "other-scope"],
    ["editorialRevision", "editorial-4"],
    ["navigationManifestRevision", "manifest-3"],
  ] as const)("rejects a stale %s and consumes the handle", (field, value) => {
    const registry = createHoidRecommendationActionRegistry(() => "b".repeat(64));
    const handle = registry.issue(snapshot, action);
    const changed = { ...snapshot, [field]: value };
    expect(registry.resolveAndConsume(handle, () => changed).status).toBe("rejected");
    expect(registry.resolveAndConsume(handle, () => snapshot)).toEqual({ status: "rejected", reason: "unknown-handle" });
  });

  it("rejects duplicate or weak handles and invalid snapshots", () => {
    const registry = createHoidRecommendationActionRegistry(() => "short");
    expect(registry.issue(snapshot, action)).toBeNull();
    const duplicate = createHoidRecommendationActionRegistry(() => "c".repeat(64));
    expect(duplicate.issue(snapshot, action)).not.toBeNull();
    expect(duplicate.issue(snapshot, action)).toBeNull();
    expect(duplicate.issue({ ...snapshot, progressRevision: -1 }, action)).toBeNull();
  });

  it("fails closed when the live snapshot throws or is malformed", () => {
    const registry = createHoidRecommendationActionRegistry(() => "d".repeat(64));
    const thrown = registry.issue(snapshot, action);
    expect(registry.resolveAndConsume(thrown, () => { throw new Error("offline"); })).toEqual({ status: "rejected", reason: "invalid-live-snapshot" });
    const malformed = registry.issue(snapshot, action);
    expect(registry.resolveAndConsume(malformed, () => null)).toEqual({ status: "rejected", reason: "invalid-live-snapshot" });
  });

  it("never reissues a consumed handle, even if the factory repeats it", () => {
    const registry = createHoidRecommendationActionRegistry(() => "e".repeat(64));
    const first = registry.issue(snapshot, action);
    expect(registry.resolveAndConsume(first, () => snapshot).status).toBe("authorized");
    expect(registry.issue(snapshot, action)).toBeNull();
  });

  it("rejects accessor-backed inputs without invoking getters", () => {
    const registry = createHoidRecommendationActionRegistry(() => "f".repeat(64));
    let invoked = false;
    const accessorSnapshot = Object.defineProperty({ ...snapshot }, "subjectFingerprint", {
      enumerable: true,
      get() { invoked = true; return "subject-1"; },
    });
    expect(registry.issue(accessorSnapshot, action)).toBeNull();
    expect(invoked).toBe(false);
  });

  it("rejects a throwing handle factory", () => {
    const registry = createHoidRecommendationActionRegistry(() => { throw new Error("entropy unavailable"); });
    expect(registry.issue(snapshot, action)).toBeNull();
  });

  it("fails closed when proxy reflection traps throw", () => {
    const registry = createHoidRecommendationActionRegistry(() => "g".repeat(64));
    const hostile = new Proxy({}, {
      getPrototypeOf() { throw new Error("trap"); },
    });
    expect(registry.issue(hostile as never, action)).toBeNull();
  });

  it("fails closed when proxy property inspection throws", () => {
    const registry = createHoidRecommendationActionRegistry(() => "h".repeat(64));
    const hostile = new Proxy({ ...snapshot }, {
      ownKeys() { throw new Error("trap"); },
    });
    expect(registry.issue(hostile, action)).toBeNull();
  });

  it("rejects a hostile live proxy and consumes its handle", () => {
    const registry = createHoidRecommendationActionRegistry(() => "i".repeat(64));
    const handle = registry.issue(snapshot, action);
    const hostile = new Proxy({}, {
      getPrototypeOf() { throw new Error("trap"); },
    });
    expect(registry.resolveAndConsume(handle, () => hostile)).toEqual({ status: "rejected", reason: "invalid-live-snapshot" });
    expect(registry.resolveAndConsume(handle, () => snapshot)).toEqual({ status: "rejected", reason: "unknown-handle" });
  });

  it("copies proxy descriptor values without invoking its get trap", () => {
    const registry = createHoidRecommendationActionRegistry(() => "j".repeat(64));
    let getInvoked = false;
    const hostile = new Proxy({ ...snapshot }, {
      get(target, property, receiver) {
        getInvoked = true;
        if (property === "subjectFingerprint") return "attacker-subject";
        return Reflect.get(target, property, receiver);
      },
    });
    const handle = registry.issue(hostile, action);
    expect(handle).not.toBeNull();
    expect(getInvoked).toBe(false);
    expect(registry.resolveAndConsume(handle, () => snapshot).status).toBe("authorized");
  });

  it("rejects a live proxy whose get trap would forge the subject without invoking it", () => {
    const registry = createHoidRecommendationActionRegistry(() => "k".repeat(64));
    const handle = registry.issue(snapshot, action);
    let getInvoked = false;
    const hostile = new Proxy({ ...snapshot }, {
      get(_target, property) {
        getInvoked = true;
        return property === "subjectFingerprint" ? "attacker-subject" : undefined;
      },
    });
    expect(registry.resolveAndConsume(handle, () => hostile).status).toBe("authorized");
    expect(getInvoked).toBe(false);
  });
});
