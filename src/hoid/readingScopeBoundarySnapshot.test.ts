import { describe, expect, it } from "vitest";
import { createHoidReadingCursor } from "./readingManifest";
import { buildHoidReadingScopeBoundarySnapshot } from "./readingScopeBoundarySnapshot";

const UPDATED_AT = "2026-11-29T14:00:00.000Z";

function snapshot(positions: readonly unknown[], revision = 1) {
  return Object.freeze({
    schemaVersion: 2,
    revision,
    positions: Object.freeze([...positions]),
    updatedAt: revision === 0 ? null : UPDATED_AT,
  });
}

function cursorPosition(bookId: string, chapter: number, order?: number) {
  const created = createHoidReadingCursor(bookId, chapter);
  if (created.status !== "ready") throw new Error("Cursor de prueba no disponible");
  return Object.freeze({
    bookId,
    cursor: created.cursor,
    ...(order === undefined ? {} : { order }),
  });
}

describe("buildHoidReadingScopeBoundarySnapshot", () => {
  it("reports the open chapter separately from the completed-through ceiling", () => {
    const progress = snapshot([cursorPosition("tfe", 8)]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "single-work",
      bookIds: ["tfe"],
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.works).toEqual([expect.objectContaining({
      bookId: "tfe",
      title: "El Imperio Final",
      status: "in-progress",
      currentChapter: 8,
      completedThroughChapter: 7,
      completedThroughEntireWork: false,
    })]);
    expect(result.authorizationEffect).toBe("none");
  });

  it("does not treat chapter one as completed reading", () => {
    const progress = snapshot([cursorPosition("tfe", 1)]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "single-work",
      bookIds: ["tfe"],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.works[0]).toMatchObject({
      currentChapter: 1,
      completedThroughChapter: null,
      completedThroughEntireWork: false,
    });
  });

  it("keeps independent ceilings for every work in an explicit comparison", () => {
    const progress = snapshot([
      cursorPosition("tfe", 4, 1),
      cursorPosition("twok", 11, 2),
    ]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["twok", "tfe"],
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.scope.bookIds).toEqual(["tfe", "twok"]);
    expect(result.works.map(work => ({
      bookId: work.bookId,
      currentChapter: work.currentChapter,
      completedThroughChapter: work.completedThroughChapter,
    }))).toEqual([
      { bookId: "tfe", currentChapter: 4, completedThroughChapter: 3 },
      { bookId: "twok", currentChapter: 11, completedThroughChapter: 10 },
    ]);
  });

  it("does not borrow a completed boundary from another work", () => {
    const progress = snapshot([
      cursorPosition("tfe", 1, 1),
      cursorPosition("twok", 20, 2),
    ]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["tfe", "twok"],
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.works[0].completedThroughChapter).toBeNull();
    expect(result.works[1].completedThroughChapter).toBe(19);
  });

  it("represents explicit whole-work completion without inventing a final chapter", () => {
    const progress = snapshot([
      { bookId: "tfe", completed: true },
      cursorPosition("twok", 6),
    ]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["tfe", "twok"],
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.works[0]).toMatchObject({
      status: "completed",
      currentChapter: null,
      completedThroughChapter: null,
      completedThroughEntireWork: true,
    });
    expect(result.works[1]).toMatchObject({
      status: "in-progress",
      currentChapter: 6,
      completedThroughChapter: 5,
      completedThroughEntireWork: false,
    });
  });

  it("allows only the verified prefix of a partially segmented work", () => {
    const progress = snapshot([cursorPosition("elantris", 47)]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "single-work",
      bookIds: ["elantris"],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.works[0]).toMatchObject({
      currentChapter: 47,
      completedThroughChapter: 46,
      verifiedChapterCount: 47,
      trackingCoverage: "partial-before-ambiguous-chapter",
    });
    expect(createHoidReadingCursor("elantris", 48)).toEqual({
      status: "unavailable",
      reason: "ambiguous-chapter",
    });
  });

  it("rejects a selected work with no active progress", () => {
    const progress = snapshot([cursorPosition("tfe", 4)]);
    expect(buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["tfe", "twok"],
    })).toEqual({ status: "unavailable", reason: "work-not-active" });
  });

  it("rejects collections and merged volumes without chapter segmentation", () => {
    const progress = snapshot([
      cursorPosition("tfe", 4),
      { bookId: "arcanum", completed: true },
    ]);
    expect(buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["tfe", "arcanum"],
    })).toEqual({
      status: "unavailable",
      reason: "chapter-structure-unavailable",
    });
  });

  it("rejects invalid progress, malformed scope and scopes outside the supported range", () => {
    expect(buildHoidReadingScopeBoundarySnapshot({ schemaVersion: 2 }, {
      mode: "single-work",
      bookIds: ["tfe"],
    })).toEqual({ status: "unavailable", reason: "invalid-progress" });

    const progress = snapshot([cursorPosition("tfe", 4)]);
    expect(buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "single-work",
      bookIds: ["tfe", "twok"],
    })).toEqual({ status: "unavailable", reason: "invalid-scope" });
    expect(buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "cross-work",
      bookIds: ["tfe"],
    })).toEqual({ status: "unavailable", reason: "invalid-scope" });
  });

  it("binds the snapshot to the exact progress revision and fingerprint", () => {
    const first = snapshot([cursorPosition("tfe", 4)], 1);
    const advanced = snapshot([cursorPosition("tfe", 5)], 2);
    const firstResult = buildHoidReadingScopeBoundarySnapshot(first, {
      mode: "single-work",
      bookIds: ["tfe"],
    });
    const advancedResult = buildHoidReadingScopeBoundarySnapshot(advanced, {
      mode: "single-work",
      bookIds: ["tfe"],
    });

    expect(firstResult.status).toBe("ready");
    expect(advancedResult.status).toBe("ready");
    if (firstResult.status !== "ready" || advancedResult.status !== "ready") return;
    expect(advancedResult.progressRevision).toBe(firstResult.progressRevision + 1);
    expect(advancedResult.progressFingerprint).not.toBe(firstResult.progressFingerprint);
    expect(advancedResult.works[0].completedThroughChapter).toBe(4);
  });

  it("returns display metadata only and excludes cursor, locator, evidence and source text", () => {
    const progress = snapshot([cursorPosition("tfe", 4)]);
    const result = buildHoidReadingScopeBoundarySnapshot(progress, {
      mode: "single-work",
      bookIds: ["tfe"],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/cursor|locator|manifestId|summary|evidence|provider|sourceText/i);
    expect(result.authorizationEffect).toBe("none");
  });

  it("rejects accessor-backed scopes without evaluating their values", () => {
    const progress = snapshot([cursorPosition("tfe", 4)]);
    const scope = Object.defineProperty(
      { mode: "single-work", bookIds: ["tfe"] },
      "mode",
      { enumerable: true, get: () => "single-work" },
    );
    expect(buildHoidReadingScopeBoundarySnapshot(progress, scope)).toEqual({
      status: "unavailable",
      reason: "invalid-scope",
    });
  });
});
