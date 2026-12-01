import { describe, expect, it } from "vitest";
import { getHoidReadingManifest } from "./readingManifest";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import {
  resolveHoidExactUnitReadingFocus,
  validateHoidExactUnitReadingFocus,
} from "./exactUnitReadingFocus";

const UPDATED_AT = "2026-12-01T02:00:00.000Z";

function snapshot(positions: readonly unknown[], revision = 1) {
  return {
    schemaVersion: 3,
    revision,
    positions,
    updatedAt: revision === 0 ? null : UPDATED_AT,
  };
}

function cursorPosition(bookId: string, selection: unknown, order?: number) {
  const created = createHoidUnitProgressCursor(bookId, selection);
  if (created.status !== "ready") {
    throw new Error("Cursor exact-unit sintético no disponible: " + created.status);
  }
  return {
    bookId,
    cursor: created.cursor,
    ...(order === undefined ? {} : { order }),
  };
}

function sawtFirstDuplicateUnit() {
  const result = getHoidReadingManifest("sawt");
  if (result.status !== "ready") throw new Error("Manifiesto sintético de Viento y Verdad no disponible");
  const unit = result.manifest.units.find(candidate =>
    candidate.chapterNumber === 12 && candidate.ordinal === 12,
  );
  if (!unit) throw new Error("La primera unidad exacta del capítulo repetido no está disponible");
  return unit;
}

describe("Hoid exact-unit reading focus", () => {
  it("resolves one active work with both chapter label and exact ordinal", () => {
    const progress = snapshot([cursorPosition("twok", { chapterNumber: 7 })]);
    const result = resolveHoidExactUnitReadingFocus({ progress });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.focus).toMatchObject({
      bookId: "twok",
      title: "El Camino de los Reyes",
      status: "in-progress",
      currentUnit: { chapterNumber: 7, ordinal: 7, labelAmbiguous: false },
      completedThroughOrdinal: 6,
      completedThroughChapter: 6,
      completedThroughEntireWork: false,
      authorizationEffect: "none",
    });
  });

  it("does not invent a completed boundary while the first unit is open", () => {
    const result = resolveHoidExactUnitReadingFocus({
      progress: snapshot([cursorPosition("tfe", { chapterNumber: 1 })]),
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.focus.currentUnit).toEqual({
      chapterNumber: 1,
      ordinal: 1,
      labelAmbiguous: false,
    });
    expect(result.focus.completedThroughOrdinal).toBeNull();
    expect(result.focus.completedThroughChapter).toBeNull();
  });

  it("represents explicit whole-work completion without inventing a final chapter", () => {
    const result = resolveHoidExactUnitReadingFocus({
      progress: snapshot([{ bookId: "twok", completed: true }]),
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.focus).toMatchObject({
      status: "completed",
      currentUnit: null,
      completedThroughOrdinal: null,
      completedThroughChapter: null,
      completedThroughEntireWork: true,
    });
  });

  it("requires a work choice when several exact-unit positions are active", () => {
    const progress = snapshot([
      cursorPosition("tfe", { chapterNumber: 3 }, 1),
      cursorPosition("twok", { chapterNumber: 7 }, 2),
    ]);
    const result = resolveHoidExactUnitReadingFocus({ progress });

    expect(result.status).toBe("selection-required");
    if (result.status !== "selection-required") return;
    expect(result.choices.map(choice => choice.bookId)).toEqual(["tfe", "twok"]);
    expect(result.choices.find(choice => choice.bookId === "twok")).toMatchObject({
      currentChapter: 7,
      currentOrdinal: 7,
      chapterLabelAmbiguous: false,
    });
  });

  it("resolves an explicitly selected active work without changing the underlying ledger", () => {
    const progress = snapshot([
      cursorPosition("tfe", { chapterNumber: 3 }, 1),
      cursorPosition("twok", { chapterNumber: 7 }, 2),
    ]);
    const result = resolveHoidExactUnitReadingFocus({ progress, selectedBookId: "twok" });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.focus.bookId).toBe("twok");
    expect(result.focus.currentUnit?.ordinal).toBe(7);
    expect(progress.revision).toBe(1);
    expect(progress.positions).toHaveLength(2);
  });

  it("identifies a duplicated chapter label by its exact ordinal", () => {
    const unit = sawtFirstDuplicateUnit();
    const progress = snapshot([cursorPosition("sawt", { chapterNumber: unit.chapterNumber, unitId: unit.id })]);
    const result = resolveHoidExactUnitReadingFocus({ progress });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.focus).toMatchObject({
      bookId: "sawt",
      status: "in-progress",
      manifestCoverage: "partial-before-ambiguous-chapter",
      currentUnit: {
        chapterNumber: 12,
        ordinal: 12,
        labelAmbiguous: true,
      },
      completedThroughOrdinal: 11,
      completedThroughChapter: 11,
      authorizationEffect: "none",
    });
  });

  it("does not collapse a later duplicate occurrence across a missing ordinal", () => {
    const result = getHoidReadingManifest("sawt");
    if (result.status !== "ready") throw new Error("Manifiesto sintético no disponible");
    const laterDuplicate = result.manifest.units.find(candidate =>
      candidate.chapterNumber === 12 && candidate.ordinal === 14,
    );
    expect(laterDuplicate).toBeDefined();
    if (!laterDuplicate) return;

    const cursor = createHoidUnitProgressCursor("sawt", { chapterNumber: laterDuplicate.chapterNumber, unitId: laterDuplicate.id });
    expect(cursor.status).toBe("unavailable");
    if (cursor.status === "unavailable") {
      expect(cursor.reason).toBe("non-contiguous-prefix");
    }
  });

  it("requires explicit selection and never chooses the first active work by array order", () => {
    const progress = snapshot([
      cursorPosition("twok", { chapterNumber: 7 }, 1),
      cursorPosition("tfe", { chapterNumber: 3 }, 2),
    ]);
    const result = resolveHoidExactUnitReadingFocus({ progress });
    expect(result.status).toBe("selection-required");
    if (result.status !== "selection-required") return;
    expect(result.choices.map(choice => choice.bookId)).toEqual(["tfe", "twok"]);
  });

  it("does not infer a default work when the ledger is empty", () => {
    expect(resolveHoidExactUnitReadingFocus({ progress: snapshot([], 0) })).toEqual({
      status: "unavailable",
      reason: "no-active-work",
    });
  });

  it("rejects an unstarted selection and malformed v3 progress", () => {
    const progress = snapshot([cursorPosition("tfe", { chapterNumber: 3 })]);
    expect(resolveHoidExactUnitReadingFocus({
      progress,
      selectedBookId: "elantris",
    })).toEqual({ status: "unavailable", reason: "selected-work-not-active" });

    expect(resolveHoidExactUnitReadingFocus({
      progress: { schemaVersion: 2, revision: 1, positions: [] },
    })).toEqual({ status: "unavailable", reason: "invalid-progress" });
  });

  it("withholds exact chapter focus when the edition structure is not segmented", () => {
    expect(resolveHoidExactUnitReadingFocus({
      progress: snapshot([{ bookId: "white-sand-1", completed: true }]),
    })).toEqual({
      status: "unavailable",
      reason: "chapter-structure-unavailable",
    });
  });

  it("rejects accessor-backed requests without invoking accessors", () => {
    const progress = snapshot([cursorPosition("tfe", { chapterNumber: 3 })]);
    let invoked = false;
    const request = Object.defineProperty(
      { progress },
      "selectedBookId",
      { enumerable: true, get: () => { invoked = true; return "tfe"; } },
    );
    expect(resolveHoidExactUnitReadingFocus(request)).toEqual({
      status: "unavailable",
      reason: "invalid-request",
    });
    expect(invoked).toBe(false);
  });

  it("exposes no cursor, EPUB locator, evidence ID or identity fingerprint", () => {
    const result = resolveHoidExactUnitReadingFocus({
      progress: snapshot([cursorPosition("twok", { chapterNumber: 4 })]),
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result.focus);
    expect(serialized).not.toContain("cursor");
    expect(serialized).not.toContain("locator");
    expect(serialized).not.toContain("evidence");
    expect(serialized).not.toContain("identityFingerprint");
    expect(result.focus.authorizationEffect).toBe("none");
  });
});

describe("validateHoidExactUnitReadingFocus", () => {
  it("accepts a focus only for the exact v3 progress snapshot", () => {
    const progress = snapshot([cursorPosition("twok", { chapterNumber: 7 })]);
    const resolved = resolveHoidExactUnitReadingFocus({ progress });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") return;
    expect(validateHoidExactUnitReadingFocus(resolved.focus, progress)).toEqual({
      status: "valid",
      focus: resolved.focus,
    });
  });

  it("invalidates the focus when the reader advances to another exact unit", () => {
    const original = snapshot([cursorPosition("twok", { chapterNumber: 7 })], 1);
    const advanced = snapshot([cursorPosition("twok", { chapterNumber: 8 })], 2);
    const resolved = resolveHoidExactUnitReadingFocus({ progress: original });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") return;
    expect(validateHoidExactUnitReadingFocus(resolved.focus, advanced)).toEqual({
      status: "stale",
      reason: "progress-changed",
    });
  });

  it("invalidates a focus when its work is no longer active", () => {
    const original = snapshot([cursorPosition("twok", { chapterNumber: 7 })]);
    const resolved = resolveHoidExactUnitReadingFocus({ progress: original });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") return;
    expect(validateHoidExactUnitReadingFocus(resolved.focus, snapshot([cursorPosition("tfe", { chapterNumber: 3 })], 2))).toEqual({
      status: "stale",
      reason: "work-no-longer-active",
    });
  });

  it("rejects forged focus records and accessor-backed nested units", () => {
    const progress = snapshot([cursorPosition("twok", { chapterNumber: 7 })]);
    const resolved = resolveHoidExactUnitReadingFocus({ progress });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") return;

    expect(validateHoidExactUnitReadingFocus({
      ...resolved.focus,
      extra: true,
    }, progress)).toEqual({ status: "invalid", reason: "invalid-focus" });

    const hostileUnit = Object.defineProperty(
      { ...resolved.focus.currentUnit },
      "ordinal",
      { enumerable: true, get: () => 7 },
    );
    const hostileFocus = { ...resolved.focus, currentUnit: hostileUnit };
    expect(validateHoidExactUnitReadingFocus(hostileFocus, progress)).toEqual({
      status: "invalid",
      reason: "invalid-focus",
    });
  });

  it("rejects invalid current progress instead of trusting an old focus", () => {
    const progress = snapshot([cursorPosition("twok", { chapterNumber: 7 })]);
    const resolved = resolveHoidExactUnitReadingFocus({ progress });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") return;
    expect(validateHoidExactUnitReadingFocus(resolved.focus, { schemaVersion: 3 })).toEqual({
      status: "invalid",
      reason: "invalid-progress",
    });
  });
});
