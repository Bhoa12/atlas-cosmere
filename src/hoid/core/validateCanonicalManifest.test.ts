import { describe, expect, it } from "vitest";
import { validateCanonicalManifest } from "./validateCanonicalManifest";

describe("validateCanonicalManifest", () => {
  it("accepts a structurally valid ordered manifest", () => {
    const result = validateCanonicalManifest({
      workId: "work-a",
      manifestRevision: "edition-1",
      sectionIds: ["s-1", "s-2"],
    });
    expect(result.valid).toBe(true);
    if (result.valid) expect(Object.isFrozen(result.manifest.sectionIds)).toBe(true);
  });

  it("rejects duplicate section IDs because order would be ambiguous", () => {
    expect(validateCanonicalManifest({
      workId: "work-a",
      manifestRevision: "edition-1",
      sectionIds: ["s-1", "s-1"],
    })).toEqual({ valid: false, reason: "duplicate-section" });
  });

  it("rejects empty or malformed manifests", () => {
    expect(validateCanonicalManifest({
      workId: " ", manifestRevision: "edition-1", sectionIds: ["s-1"],
    })).toEqual({ valid: false, reason: "empty-identifier" });
    expect(validateCanonicalManifest({
      workId: "work-a", manifestRevision: "edition-1", sectionIds: [],
    })).toEqual({ valid: false, reason: "empty-sections" });
    expect(validateCanonicalManifest(null)).toEqual({ valid: false, reason: "invalid-shape" });
  });

  it("does not mutate the caller's section array", () => {
    const sections = ["s-1", "s-2"];
    const result = validateCanonicalManifest({
      workId: "work-a", manifestRevision: "edition-1", sectionIds: sections,
    });
    expect(sections).toEqual(["s-1", "s-2"]);
    expect(result.valid).toBe(true);
  });
});
