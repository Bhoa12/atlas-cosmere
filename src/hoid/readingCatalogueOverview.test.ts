import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { projectHoidCursorProgressSnapshot } from "./cursorEvidenceRuntime";
import { fingerprintHoidCursorProgressProjection } from "./cursorProgressFingerprint";
import { createHoidReadingCursor, getHoidReadingManifest } from "./readingManifest";
import { buildHoidReadingCatalogueOverview } from "./readingCatalogueOverview";

const UPDATED_AT = "2026-11-29T13:30:00.000Z";

function snapshot(positions: readonly unknown[], revision = 1) {
  return Object.freeze({
    schemaVersion: 2,
    revision,
    positions: Object.freeze([...positions]),
    updatedAt: revision === 0 ? null : UPDATED_AT,
  });
}

function cursorPosition(bookId: string, chapterNumber: number, order?: number) {
  const result = createHoidReadingCursor(bookId, chapterNumber);
  if (result.status !== "ready") throw new Error("Cursor de prueba no disponible");
  return Object.freeze({
    bookId,
    cursor: result.cursor,
    ...(order === undefined ? {} : { order }),
  });
}

function scopeFor(progress: unknown) {
  const projection = projectHoidCursorProgressSnapshot(progress);
  if (projection.status !== "ready") throw new Error("Progreso de prueba no disponible");
  return Object.freeze({
    revision: projection.revision,
    fingerprint: fingerprintHoidCursorProgressProjection(projection),
  });
}

describe("buildHoidReadingCatalogueOverview", () => {
  it("separates all catalogued works into trackable and untracked discovery groups", () => {
    const progress = snapshot([], 0);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    const manifestReadyCount = HOID_SOURCE_BIBLIOGRAPHY.filter(
      work => getHoidReadingManifest(work.id).status === "ready",
    ).length;
    expect(result.totalWorkCount).toBe(HOID_SOURCE_BIBLIOGRAPHY.length);
    expect(result.counts.inProgress).toBe(0);
    expect(result.counts.completed).toBe(0);
    expect(result.counts.trackableUnstarted).toBe(manifestReadyCount);
    expect(result.counts.trackingUnavailable).toBe(
      HOID_SOURCE_BIBLIOGRAPHY.length - manifestReadyCount,
    );
    expect(result.counts.trackableUnstarted + result.counts.trackingUnavailable)
      .toBe(result.totalWorkCount);
  });

  it("separates continuing, completed and manually discoverable works", () => {
    const progress = snapshot([
      cursorPosition("tfe", 4, 1),
      Object.freeze({ bookId: "woa", completed: true, order: 2 }),
    ]);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    expect(result.inProgress).toEqual([expect.objectContaining({
      workId: "tfe",
      title: "El Imperio Final",
      currentPosition: {
        kind: "numbered-chapter",
        chapterNumber: 4,
        completedThroughChapter: 3,
      },
    })]);
    expect(result.completed).toEqual([expect.objectContaining({
      workId: "woa",
      title: "El Pozo de la Ascensión",
    })]);
    expect(result.trackableUnstarted.some(item => item.workId === "tfe")).toBe(false);
    expect(result.trackableUnstarted.some(item => item.workId === "woa")).toBe(false);
  });

  it("does not mark chapter one as already completed", () => {
    const progress = snapshot([cursorPosition("tfe", 1)]);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.inProgress[0].currentPosition).toEqual({
      kind: "numbered-chapter",
      chapterNumber: 1,
      completedThroughChapter: null,
    });
  });

  it("preserves exact progress for several active works without implying a cross-work order", () => {
    const progress = snapshot([
      cursorPosition("twok", 7, 2),
      cursorPosition("tfe", 4, 1),
    ]);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.inProgress.map(item => item.workId)).toEqual(["tfe", "twok"]);
    expect(result.inProgress.map(item => item.currentPosition)).toEqual([
      { kind: "numbered-chapter", chapterNumber: 4, completedThroughChapter: 3 },
      { kind: "numbered-chapter", chapterNumber: 7, completedThroughChapter: 6 },
    ]);
  });

  it("labels a partial but usable manifest as partial rather than fully verified", () => {
    const progress = snapshot([], 0);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.trackableUnstarted.find(item => item.workId === "elantris")?.trackingCoverage)
      .toBe("partial-before-ambiguous-chapter");
  });

  it("rejects a cursor at an ambiguous chapter boundary instead of inventing a numeric position", () => {
    const manifestResult = getHoidReadingManifest("elantris");
    if (manifestResult.status !== "ready") throw new Error("Manifiesto de prueba no disponible");
    const ambiguousUnit = manifestResult.manifest.units.find(unit => unit.chapterNumber === 48);
    if (!ambiguousUnit) throw new Error("Unidad ambigua de prueba no disponible");
    const progress = snapshot([{
      bookId: "elantris",
      cursor: {
        schemaVersion: 1,
        manifestId: manifestResult.manifest.manifestId,
        bookId: "elantris",
        unitId: ambiguousUnit.id,
        ordinal: ambiguousUnit.ordinal,
        chapterNumber: ambiguousUnit.chapterNumber,
      },
    }]);
    expect(buildHoidReadingCatalogueOverview(progress, {
      revision: 1,
      fingerprint: "a".repeat(64),
    })).toEqual({ status: "unavailable", reason: "invalid-progress" });
  });

  it("does not offer works with unverified segmentation as chapter-trackable discovery", () => {
    const progress = snapshot([], 0);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.trackingUnavailable.map(item => item.workId)).toContain("arcanum");
    expect(result.trackingUnavailable.map(item => item.workId)).toContain("white-sand-1");
    expect(result.trackableUnstarted.some(item => item.workId === "arcanum")).toBe(false);
  });

  it("keeps explicitly completed works visible even when chapter segmentation is unavailable", () => {
    const progress = snapshot([{ bookId: "arcanum", completed: true }]);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.completed.map(item => item.workId)).toContain("arcanum");
    expect(result.trackingUnavailable.map(item => item.workId)).not.toContain("arcanum");
  });

  it("sorts discovery and status groups alphabetically rather than by bibliography order", () => {
    const progress = snapshot([], 0);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const titles = result.trackableUnstarted.map(item => item.title);
    expect(titles).toEqual([...titles].sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" }),
    ));
  });

  it("rejects a stale progress revision or fingerprint", () => {
    const progress = snapshot([cursorPosition("tfe", 3)]);
    const scope = scopeFor(progress);
    expect(buildHoidReadingCatalogueOverview(progress, {
      revision: scope.revision + 1,
      fingerprint: scope.fingerprint,
    })).toEqual({ status: "unavailable", reason: "stale-progress" });
    expect(buildHoidReadingCatalogueOverview(progress, {
      revision: scope.revision,
      fingerprint: "a".repeat(64),
    })).toEqual({ status: "unavailable", reason: "stale-progress" });
  });

  it("rejects malformed, duplicate or untrusted progress and malformed scope", () => {
    const empty = snapshot([], 0);
    expect(buildHoidReadingCatalogueOverview({ schemaVersion: 1 }, scopeFor(empty)))
      .toEqual({ status: "unavailable", reason: "invalid-progress" });
    const duplicate = snapshot([
      cursorPosition("tfe", 2),
      cursorPosition("tfe", 3),
    ]);
    expect(buildHoidReadingCatalogueOverview(duplicate, scopeFor(duplicate)))
      .toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(buildHoidReadingCatalogueOverview(empty, { revision: 0 }))
      .toEqual({ status: "unavailable", reason: "invalid-scope" });
  });

  it("returns metadata only and no narrative or private EPUB fields", () => {
    const progress = snapshot([cursorPosition("tfe", 3)]);
    const result = buildHoidReadingCatalogueOverview(progress, scopeFor(progress));
    expect(result.status).toBe("ready");
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/plot|summary|prerequisite|claimId|evidenceId|locatorId|manifestId|fingerprint/i);
    expect(serialized).not.toContain("chapter title");
  });
});
