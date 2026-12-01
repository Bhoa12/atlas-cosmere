import { describe, expect, it } from "vitest";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { buildHoidUnitProgressReadingContext } from "./unitProgressReadingContext";
import { projectHoidConversationReadingContextForDisplay } from "./conversationReadingContextDisplay";
import type { HoidUnitProgressSnapshot } from "./unitProgressLedger";

function contextFor(bookIds: readonly string[] = ["twok"]) {
  const positions: HoidUnitProgressSnapshot["positions"][number][] = [];
  for (const [index, bookId] of bookIds.entries()) {
    const cursor = createHoidUnitProgressCursor(bookId, {
      chapterNumber: bookId === "twok" ? 4 : 3,
    });
    if (cursor.status !== "ready") throw new Error("Synthetic exact-unit cursor unavailable");
    positions.push(Object.freeze({ bookId, cursor: cursor.cursor, order: index }));
  }
  const snapshot: HoidUnitProgressSnapshot = Object.freeze({
    schemaVersion: 3,
    revision: 7,
    positions: Object.freeze(positions),
    updatedAt: "2026-12-01T04:00:00.000Z",
  });
  const result = buildHoidUnitProgressReadingContext(snapshot);
  if (result.status !== "ready") throw new Error("Synthetic reading context unavailable");
  return result.context;
}

describe("Hoid conversation reading context display projection", () => {
  it("projects only the answer's single-work scope and strips internal progress identity", () => {
    const result = projectHoidConversationReadingContextForDisplay(
      contextFor(["twok", "warbreaker"]),
      { mode: "single-work", bookIds: ["twok"] },
    );
    expect(result).toMatchObject({
      kind: "hoid-conversation-reading-context-display",
      scope: { mode: "single-work", bookIds: ["twok"] },
      positions: [{
        bookId: "twok",
        title: "El Camino de los Reyes",
        status: "in-progress",
        currentUnit: {
          chapterNumber: 4,
          ordinal: 4,
          labelAmbiguous: false,
        },
        completedThroughOrdinal: 3,
        nextLockedUnitOrdinal: 4,
        manifestCoverage: "verified-numeric-chapters",
      }],
      authorizationEffect: "none",
    });
    const serialized = JSON.stringify(result);
    for (const forbidden of [
      "progressFingerprint",
      "identityFingerprint",
      "unitId",
      "revision",
      "updatedAt",
      "evidenceId",
      "locator",
    ]) expect(serialized).not.toContain(forbidden);
    expect(serialized).not.toContain("warbreaker");
  });

  it("keeps all and only explicitly scoped works in canonical order", () => {
    const result = projectHoidConversationReadingContextForDisplay(
      contextFor(["twok", "warbreaker"]),
      { mode: "cross-work", bookIds: ["warbreaker", "twok"] },
    );
    expect(result?.scope.bookIds).toEqual(["twok", "warbreaker"]);
    expect(result?.positions.map(position => position.bookId)).toEqual(["twok", "warbreaker"]);
  });

  it("projects an explicitly completed work without inventing a current chapter", () => {
    const snapshot: HoidUnitProgressSnapshot = Object.freeze({
      schemaVersion: 3,
      revision: 8,
      positions: Object.freeze([Object.freeze({ bookId: "twok", completed: true as const })]),
      updatedAt: "2026-12-01T04:05:00.000Z",
    });
    const context = buildHoidUnitProgressReadingContext(snapshot);
    if (context.status !== "ready") throw new Error("Synthetic completed context unavailable");
    const result = projectHoidConversationReadingContextForDisplay(
      context.context,
      { mode: "single-work", bookIds: ["twok"] },
    );
    expect(result?.positions).toEqual([{
      bookId: "twok",
      title: "El Camino de los Reyes",
      status: "completed",
      completedThrough: "entire-work",
    }]);
  });

  it("withholds invalid scopes and scopes that are not fully represented in progress", () => {
    const context = contextFor(["twok"]);
    expect(projectHoidConversationReadingContextForDisplay(context, null)).toBeNull();
    expect(projectHoidConversationReadingContextForDisplay(context, {
      mode: "cross-work",
      bookIds: ["twok", "warbreaker"],
    })).toBeNull();
    expect(projectHoidConversationReadingContextForDisplay(context, {
      mode: "single-work",
      bookIds: ["unknown-work"],
    })).toBeNull();
  });

  it("rejects malformed, duplicate or internally inconsistent positions", () => {
    const context = contextFor();
    expect(projectHoidConversationReadingContextForDisplay({
      ...context,
      positions: [...context.positions, context.positions[0]],
      startedCount: 2,
      inProgressCount: 2,
    }, { mode: "single-work", bookIds: ["twok"] })).toBeNull();

    const position = context.positions[0];
    if (position.status !== "in-progress") throw new Error("Expected active synthetic work");
    expect(projectHoidConversationReadingContextForDisplay({
      ...context,
      positions: [{
        ...position,
        nextLockedUnitOrdinal: position.currentUnit.ordinal + 1,
      }],
    }, { mode: "single-work", bookIds: ["twok"] })).toBeNull();
  });

  it("rejects fields belonging to the other progress-position variant", () => {
    const context = contextFor();
    const position = context.positions[0];
    expect(projectHoidConversationReadingContextForDisplay({
      ...context,
      positions: [{ ...position, completedThrough: "entire-work" }],
    }, { mode: "single-work", bookIds: ["twok"] })).toBeNull();
  });

  it("fails closed when a proxy throws during structural inspection", () => {
    const context = contextFor();
    const hostile = new Proxy(context, {
      getOwnPropertyDescriptor() {
        throw new Error("untrusted proxy trap");
      },
    });
    expect(projectHoidConversationReadingContextForDisplay(
      hostile,
      { mode: "single-work", bookIds: ["twok"] },
    )).toBeNull();
  });

  it("rejects accessor-backed context without evaluating getters", () => {
    const context = contextFor();
    let evaluated = false;
    const hostile = Object.defineProperty({ ...context }, "progressFingerprint", {
      enumerable: true,
      get() {
        evaluated = true;
        return "a".repeat(64);
      },
    });
    expect(projectHoidConversationReadingContextForDisplay(
      hostile,
      { mode: "single-work", bookIds: ["twok"] },
    )).toBeNull();
    expect(evaluated).toBe(false);
  });

  it("rejects extra fields rather than forwarding unknown context metadata", () => {
    const context = contextFor();
    expect(projectHoidConversationReadingContextForDisplay({
      ...context,
      rawSourceText: "must never cross the display boundary",
    }, { mode: "single-work", bookIds: ["twok"] })).toBeNull();
  });
});
