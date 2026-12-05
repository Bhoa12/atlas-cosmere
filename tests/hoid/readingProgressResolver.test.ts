import { describe, expect, it } from "vitest";
import { resolveReadingProgress, type ReadingManifest } from "../../src/hoid/readingProgressResolver";

const manifest: ReadingManifest = {
  workId: "work-a",
  editionId: "edition-es",
  revision: "rev-1",
  units: [
    { unitId: "u1", label: "Prólogo", ordinal: 0 },
    { unitId: "u2", label: "Capítulo 1", ordinal: 1 },
    { unitId: "u3", label: "Capítulo 2", ordinal: 2 },
  ],
};

describe("resolveReadingProgress", () => {
  it("resolves only through the matching trusted manifest", () => {
    expect(resolveReadingProgress({
      workId: "work-a", editionId: "edition-es", revision: "rev-1", chapterLabel: "Capítulo 2",
    }, manifest)).toEqual({
      status: "resolved", workId: "work-a", editionId: "edition-es",
      revision: "rev-1", unitId: "u3", ordinal: 2,
    });
  });

  it("does not infer an ordinal from an unknown chapter label", () => {
    expect(resolveReadingProgress({
      workId: "work-a", editionId: "edition-es", revision: "rev-1", chapterLabel: "Capítulo 99",
    }, manifest)).toEqual({ status: "unresolved", reason: "chapter-not-found" });
  });

  it("rejects stale or cross-edition coordinates", () => {
    expect(resolveReadingProgress({
      workId: "work-a", editionId: "edition-en", revision: "rev-1", chapterLabel: "Capítulo 1",
    }, manifest)).toEqual({ status: "unresolved", reason: "scope-mismatch" });
  });

  it("rejects duplicate labels instead of choosing one", () => {
    const ambiguous = { ...manifest, units: [
      ...manifest.units,
      { unitId: "u4", label: "Capítulo 1", ordinal: 3 },
    ] };
    expect(resolveReadingProgress({
      workId: "work-a", editionId: "edition-es", revision: "rev-1", chapterLabel: "Capítulo 1",
    }, ambiguous)).toEqual({ status: "unresolved", reason: "ambiguous-chapter" });
  });

  it("rejects malformed manifests", () => {
    const malformed = { ...manifest, units: [
      { unitId: "u1", label: "A", ordinal: 0 },
      { unitId: "u1", label: "B", ordinal: 1 },
    ] };
    expect(resolveReadingProgress({
      workId: "work-a", editionId: "edition-es", revision: "rev-1", chapterLabel: "A",
    }, malformed)).toEqual({ status: "unresolved", reason: "manifest-invalid" });
  });
});
