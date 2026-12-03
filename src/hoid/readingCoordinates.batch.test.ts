import { describe, expect, it } from "vitest";
import { compareEvidenceSectionsToProgress, type ReadingManifest } from "./readingCoordinates";

const manifest: ReadingManifest = {
  bookId: "work-a", editionId: "edition-1", revision: "manifest-3",
  sections: [
    { sectionId: "front", ordinal: 0 },
    { sectionId: "ch-1", ordinal: 1 },
    { sectionId: "interlude-x", ordinal: 2 },
    { sectionId: "ch-2", ordinal: 3 },
  ],
};

describe("single-snapshot evidence/progress comparison", () => {
  it("compares all evidence against one canonical progress position", () => {
    expect(compareEvidenceSectionsToProgress(manifest, ["front", "ch-1", "ch-2"], "interlude-x"))
      .toEqual({ status: "compared", comparisons: ["same-or-before", "same-or-before", "after"] });
  });

  it("returns incomparable for unknown evidence or progress sections", () => {
    expect(compareEvidenceSectionsToProgress(manifest, ["missing"], "ch-1"))
      .toEqual({ status: "compared", comparisons: ["incomparable"] });
    expect(compareEvidenceSectionsToProgress(manifest, ["ch-1"], "missing"))
      .toEqual({ status: "compared", comparisons: ["incomparable"] });
  });

  it("rejects empty, duplicate, sparse, and accessor-backed batches", () => {
    expect(compareEvidenceSectionsToProgress(manifest, [], "ch-1")).toEqual({ status: "invalid-input" });
    expect(compareEvidenceSectionsToProgress(manifest, ["ch-1", "ch-1"], "ch-1")).toEqual({ status: "invalid-input" });
    const sparse = new Array(1);
    expect(compareEvidenceSectionsToProgress(manifest, sparse, "ch-1")).toEqual({ status: "invalid-input" });
    let invoked = false;
    const hostile = ["ch-1"];
    Object.defineProperty(hostile, "0", { enumerable: true, get() { invoked = true; return "ch-1"; } });
    expect(compareEvidenceSectionsToProgress(manifest, hostile, "ch-1")).toEqual({ status: "invalid-input" });
    expect(invoked).toBe(false);
  });

  it("fails closed for malformed manifests and hostile proxies", () => {
    expect(compareEvidenceSectionsToProgress({ ...manifest, sections: [] }, ["ch-1"], "ch-1"))
      .toEqual({ status: "invalid-manifest" });
    const hostile = new Proxy(manifest, { ownKeys() { throw new Error("trap"); } });
    expect(compareEvidenceSectionsToProgress(hostile, ["ch-1"], "ch-1")).toEqual({ status: "invalid-manifest" });
  });
});
