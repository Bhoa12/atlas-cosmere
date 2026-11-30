import { describe, expect, it } from "vitest";
import { buildHoidUnitProgressReadingContext } from "./unitProgressReadingContext";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import type { HoidUnitProgressSnapshot } from "./unitProgressLedger";

const UPDATED_AT = "2026-11-30T00:00:00.000Z";

function cursor(bookId: string, chapterNumber: number, unitId?: string) {
  const created = createHoidUnitProgressCursor(bookId, {
    chapterNumber,
    ...(unitId ? { unitId } : {}),
  });
  if (created.status !== "ready") throw new Error("Synthetic exact-unit cursor unavailable");
  return created.cursor;
}

function snapshot(
  positions: readonly HoidUnitProgressSnapshot["positions"][number][],
  revision = 4,
): HoidUnitProgressSnapshot {
  return Object.freeze({
    schemaVersion: 3,
    revision,
    positions: Object.freeze([...positions]),
    updatedAt: revision === 0 ? null : UPDATED_AT,
  });
}

describe("buildHoidUnitProgressReadingContext", () => {
  it("projects an empty v3 ledger without inventing a current work", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([], 0));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions).toEqual([]);
    expect(result.context.startedCount).toBe(0);
    expect(result.context.catalogSize).toBe(result.context.trackableWorkCount + result.context.untrackedWorkCount);
    expect(result.context.unitScope).toBe("verified-numbered-chapters-only");
  });

  it("keeps the open chapter separate from the exact completed prefix", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "twok", cursor: cursor("twok", 7), order: 0 },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions[0]).toMatchObject({
      bookId: "twok",
      title: "El Camino de los Reyes",
      status: "in-progress",
      currentUnit: {
        unitId: "chapter:007",
        ordinal: 7,
        chapterNumber: 7,
        chapterLabelAmbiguous: false,
      },
      completedThroughOrdinal: 6,
      completedThroughChapter: 6,
      nextLockedUnitOrdinal: 7,
      manifestCoverage: "verified-numeric-chapters",
    });
  });

  it("does not mark the first open unit as completed", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "tfe", cursor: cursor("tfe", 1) },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions[0]).toMatchObject({
      currentUnit: { ordinal: 1, chapterNumber: 1 },
      completedThroughOrdinal: null,
      completedThroughChapter: null,
      nextLockedUnitOrdinal: 1,
    });
  });

  it("preserves exact identity for a duplicated visible chapter label", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "sawt", cursor: cursor("sawt", 12, "chapter:012:unit:012") },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions[0]).toMatchObject({
      bookId: "sawt",
      status: "in-progress",
      currentUnit: {
        unitId: "chapter:012:unit:012",
        ordinal: 12,
        chapterNumber: 12,
        chapterLabelAmbiguous: true,
      },
      completedThroughOrdinal: 11,
      completedThroughChapter: 11,
      nextLockedUnitOrdinal: 12,
      manifestCoverage: "partial-before-ambiguous-chapter",
    });
  });

  it("does not infer whole-work completion from the final known numbered chapter", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "twok", cursor: cursor("twok", 75) },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions[0]).toMatchObject({
      status: "in-progress",
      currentUnit: { ordinal: 75, chapterNumber: 75 },
      completedThroughOrdinal: 74,
      nextLockedUnitOrdinal: 75,
    });
    expect(result.context.positions[0]).not.toHaveProperty("completedThrough");
  });

  it("accepts only explicit whole-work completion", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "tfe", completed: true },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions[0]).toEqual({
      bookId: "tfe",
      title: "El Imperio Final",
      status: "completed",
      completedThrough: "entire-work",
    });
  });

  it("preserves explicit reading order and deterministically orders unspecified works", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "tfe", cursor: cursor("tfe", 2), order: 2 },
      { bookId: "twok", cursor: cursor("twok", 3), order: 1 },
      { bookId: "elantris", completed: true },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.context.positions.map(position => position.bookId)).toEqual([
      "twok",
      "tfe",
      "elantris",
    ]);
  });

  it("rejects malformed, duplicate-book and stale-manifest progress", () => {
    expect(buildHoidUnitProgressReadingContext({ schemaVersion: 2 })).toEqual({
      status: "unavailable",
      reason: "invalid-progress",
    });
    expect(buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "twok", cursor: cursor("twok", 2) },
      { bookId: "twok", cursor: cursor("twok", 3) },
    ]))).toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "twok", cursor: { ...cursor("twok", 2), manifestId: "stale" } as never },
    ]))).toEqual({ status: "unavailable", reason: "invalid-progress" });
  });

  it("returns metadata only and never includes EPUB locators or narrative text", () => {
    const result = buildHoidUnitProgressReadingContext(snapshot([
      { bookId: "tfe", cursor: cursor("tfe", 3) },
    ]));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("summary");
    expect(serialized).not.toContain("plot");
    expect(serialized).not.toContain("locatorId");
    expect(serialized).not.toContain("navigationSha256");
    expect(serialized).not.toContain("epub");
    expect(serialized).not.toContain("chapter title");
    expect(result.context.progressFingerprint).toMatch(/^[a-f0-9]{64}$/u);
  });
});
