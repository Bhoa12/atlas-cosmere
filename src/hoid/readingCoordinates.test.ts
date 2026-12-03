import { describe, expect, it } from "vitest";
import { compareReadingSections, resolveReadingCoordinate, type ReadingManifest } from "./readingCoordinates";

const manifest: ReadingManifest = {
  bookId: "work-a", editionId: "edition-1", revision: "manifest-3",
  sections: [{ sectionId: "front", ordinal: 0 }, { sectionId: "ch-1", ordinal: 1 }, { sectionId: "interlude-x", ordinal: 2 }],
};
const request = { bookId: "work-a", editionId: "edition-1", manifestRevision: "manifest-3", sectionId: "ch-1" };

describe("canonical reading coordinates", () => {
  it("resolves exact section metadata", () => {
    expect(resolveReadingCoordinate(manifest, request)).toEqual({
      status: "resolved",
      coordinate: { bookId: "work-a", editionId: "edition-1", manifestRevision: "manifest-3", sectionId: "ch-1", ordinal: 1 },
    });
  });
  it("rejects a stale manifest revision", () => {
    expect(resolveReadingCoordinate(manifest, { ...request, manifestRevision: "manifest-2" })).toEqual({ status: "scope-mismatch" });
  });
  it("does not infer a chapter from a missing section", () => {
    expect(resolveReadingCoordinate(manifest, { ...request, sectionId: "ch-99" })).toEqual({ status: "unknown-position" });
  });
  it("rejects duplicate IDs or ordinals in a manifest", () => {
    expect(resolveReadingCoordinate({ ...manifest, sections: [...manifest.sections, { sectionId: "ch-1", ordinal: 3 }] }, request))
      .toEqual({ status: "invalid-manifest" });
    expect(resolveReadingCoordinate({ ...manifest, sections: [...manifest.sections, { sectionId: "ch-2", ordinal: 1 }] }, request))
      .toEqual({ status: "invalid-manifest" });
  });
  it("compares section IDs only through one validated manifest", () => {
    expect(compareReadingSections(manifest, "ch-1", "interlude-x")).toBe("same-or-before");
    expect(compareReadingSections(manifest, "interlude-x", "ch-1")).toBe("after");
    expect(compareReadingSections(manifest, "ch-1", "missing")).toBe("incomparable");
    expect(compareReadingSections({ ...manifest, revision: "manifest-4" }, "ch-1", "interlude-x")).toBe("same-or-before");
  });
  it("does not accept caller-supplied ordinals as comparison authority", () => {
    const forged = { ...request, ordinal: 0 };
    expect(forged.ordinal).toBe(0);
    expect(compareReadingSections(manifest, forged.sectionId, "interlude-x")).toBe("same-or-before");
    expect(compareReadingSections(manifest, "interlude-x", forged.sectionId)).toBe("after");
  });
  it("rejects accessor-backed fields without invoking them", () => {
    let invoked = false;
    const hostile = Object.defineProperty({ ...request }, "sectionId", {
      enumerable: true, get() { invoked = true; return "ch-1"; },
    });
    expect(resolveReadingCoordinate(manifest, hostile)).toEqual({ status: "scope-mismatch" });
    expect(invoked).toBe(false);
  });
  it("rejects throwing proxies without escaping the resolver", () => {
    const hostile = new Proxy(manifest, { ownKeys() { throw new Error("trap"); } });
    expect(resolveReadingCoordinate(hostile, request)).toEqual({ status: "invalid-manifest" });
    const hostileManifest = new Proxy(manifest, { ownKeys() { throw new Error("trap"); } });
    expect(compareReadingSections(hostileManifest, "ch-1", "interlude-x")).toBe("incomparable");
  });
  it("rejects extra and symbol properties", () => {
    expect(resolveReadingCoordinate(manifest, { ...request, injected: true })).toEqual({ status: "scope-mismatch" });
    const withSymbol = { ...manifest, [Symbol("hidden")]: true };
    expect(resolveReadingCoordinate(withSymbol, request)).toEqual({ status: "invalid-manifest" });
  });
});
