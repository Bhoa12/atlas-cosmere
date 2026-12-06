import { describe, expect, it } from "vitest";
import { transitionSourceLifecycle } from "../../src/hoid/sourceLifecycle";

describe("source lifecycle", () => {
  it("does not skip catalog -> located -> parsed stages", () => {
    expect(transitionSourceLifecycle({ status: "catalog-only" }, {
      type: "parse", manifestRevision: "m1",
    })).toEqual({ ok: false, reason: "invalid-transition" });
  });

  it("requires provenance and a locator before evidence-ready", () => {
    const parsed = { status: "parsed", assetId: "asset-1", manifestRevision: "m1" } as const;
    expect(transitionSourceLifecycle(parsed, {
      type: "index-evidence", evidenceId: "e1", locator: "", provenanceId: "p1",
    })).toEqual({ ok: false, reason: "missing-metadata" });
  });

  it("does not treat catalog metadata as evidence", () => {
    expect(transitionSourceLifecycle({ status: "catalog-only" }, {
      type: "index-evidence", evidenceId: "e1", locator: "loc", provenanceId: "p1",
    })).toEqual({ ok: false, reason: "invalid-transition" });
  });

  it("contains throwing input accessors", () => {
    const hostile = Object.defineProperty({}, "type", { get() { throw new Error("hostile"); } });
    expect(transitionSourceLifecycle({ status: "catalog-only" }, hostile as never))
      .toEqual({ ok: false, reason: "invalid-event" });
  });
});
