import { describe, expect, it } from "vitest";
import {
  emptyHoidUnitProgressSnapshot,
  HoidUnitProgressLedger,
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressSnapshot,
  type HoidUnitProgressStore,
} from "./unitProgressLedger";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { getHoidReadingManifest } from "./readingManifest";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import { HoidExactUnitReadingFocusCoordinator } from "./exactUnitReadingFocusCoordinator";

const fixedNow = () => "2026-12-01T03:30:00.000Z";
const confirmed = Object.freeze({ confirmed: true as const });

class MemoryUnitProgressStore implements HoidUnitProgressStore {
  value: unknown = emptyHoidUnitProgressSnapshot();
  failReads = false;
  writes = 0;

  async read(): Promise<unknown> {
    if (this.failReads) throw new Error("read failed");
    return this.value;
  }

  async compareAndSwap(
    expectedRevision: number,
    next: HoidUnitProgressSnapshot,
  ): Promise<boolean> {
    const current = validateHoidUnitProgressSnapshot(this.value);
    const candidate = validateHoidUnitProgressSnapshot(next);
    if (
      current.status !== "valid" ||
      candidate.status !== "valid" ||
      current.snapshot.revision !== expectedRevision
    ) return false;
    this.value = candidate.snapshot;
    this.writes += 1;
    return true;
  }
}

function cursor(bookId: string, chapterNumber: number) {
  const result = createHoidUnitProgressCursor(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic exact-unit cursor unavailable");
  return result.cursor;
}

async function setup(bookIds: readonly string[] = ["tfe"]) {
  const store = new MemoryUnitProgressStore();
  const writer = new HoidUnitProgressLedger(store, fixedNow);
  let revision = 0;
  for (const bookId of bookIds) {
    const result = await writer.setInitialCursor(
      bookId,
      cursor(bookId, bookId === "twok" ? 7 : 3),
      revision,
      confirmed,
    );
    if (result.status !== "ready") throw new Error("Synthetic progress seed failed");
    revision = result.snapshot.revision;
  }
  const progress = new HoidUnitProgressCoordinator(store, fixedNow);
  const focus = new HoidExactUnitReadingFocusCoordinator(progress);
  return { store, writer, progress, focus };
}

describe("HoidExactUnitReadingFocusCoordinator", () => {
  it("refreshes durable v3 progress and projects an exact chapter plus ordinal", async () => {
    const { focus, store } = await setup();
    const writesBefore = store.writes;

    const result = await focus.refresh();

    expect(result).toMatchObject({
      status: "ready",
      focus: {
        bookId: "tfe",
        title: "El Imperio Final",
        status: "in-progress",
        currentUnit: { chapterNumber: 3, ordinal: 3, labelAmbiguous: false },
        completedThroughOrdinal: 2,
        authorizationEffect: "none",
      },
    });
    expect(store.writes).toBe(writesBefore);
  });

  it("requires an explicit selection when multiple works are active", async () => {
    const { focus } = await setup(["tfe", "twok"]);

    expect(await focus.refresh()).toMatchObject({
      status: "selection-required",
      choices: [
        { bookId: "tfe", currentChapter: 3, currentOrdinal: 3 },
        { bookId: "twok", currentChapter: 7, currentOrdinal: 7 },
      ],
    });
    expect(await focus.refresh("twok")).toMatchObject({
      status: "ready",
      focus: { bookId: "twok", currentUnit: { chapterNumber: 7, ordinal: 7 } },
    });
  });

  it("marks the current focus stale as soon as another coordinator commits progress", async () => {
    const { focus, writer, progress } = await setup();
    expect((await focus.refresh()).status).toBe("ready");

    const advanced = await writer.advance("tfe", cursor("tfe", 4), 1, confirmed);
    expect(advanced.status).toBe("ready");

    await progress.refresh();
    expect(focus.getSnapshot()).toEqual({
      status: "stale",
      reason: "progress-changed",
    });
  });

  it("requires a fresh read before replacing a stale focus", async () => {
    const { focus, writer, progress } = await setup();
    await focus.refresh();
    await writer.advance("tfe", cursor("tfe", 4), 1, confirmed);
    await progress.refresh();

    expect(await focus.refresh()).toMatchObject({
      status: "ready",
      focus: { currentUnit: { chapterNumber: 4, ordinal: 4 } },
    });
  });

  it("does not choose a work by array order after the active set changes", async () => {
    const { focus, writer, progress } = await setup(["tfe"]);
    expect((await focus.refresh()).status).toBe("ready");

    await writer.setInitialCursor("twok", cursor("twok", 7), 1, confirmed);
    await progress.refresh();

    expect(focus.getSnapshot()).toMatchObject({
      status: "stale",
      reason: "progress-changed",
    });
    expect(await focus.refresh()).toMatchObject({
      status: "selection-required",
    });
  });

  it("fails closed when the durable progress source is unavailable", async () => {
    const { focus, store } = await setup();
    store.failReads = true;

    expect(await focus.refresh()).toEqual({
      status: "unavailable",
      reason: "progress-unavailable",
    });
  });

  it("rejects malformed work selection without reading or mutating progress", async () => {
    const { focus, store } = await setup();
    const writesBefore = store.writes;

    expect(await focus.refresh(" tfe ")).toEqual({
      status: "unavailable",
      reason: "invalid-selection",
    });
    expect(store.writes).toBe(writesBefore);
  });

  it("exposes no cursor, locator, evidence, manifest ID or progress fingerprint", async () => {
    const { focus } = await setup();
    const result = await focus.refresh();
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    const serialized = JSON.stringify(result.focus);
    expect(serialized).not.toContain("cursor");
    expect(serialized).not.toContain("locator");
    expect(serialized).not.toContain("evidence");
    expect(serialized).not.toContain("manifestId");
    expect(serialized).not.toContain("Fingerprint");
    expect(result.focus.authorizationEffect).toBe("none");
  });

  it("publishes state changes while isolating observer exceptions", async () => {
    const { focus } = await setup();
    let events = 0;
    focus.subscribe(() => { throw new Error("observer failed"); });
    focus.subscribe(() => { events += 1; });

    await focus.refresh();

    expect(events).toBeGreaterThanOrEqual(2);
    expect(focus.getSnapshot().status).toBe("ready");
  });

  it("disposes only the focus projection and leaves the shared progress coordinator usable", async () => {
    const { focus, progress } = await setup();
    await focus.refresh();
    focus.dispose();

    expect(focus.getSnapshot()).toEqual({ status: "disposed" });
    expect((await progress.refresh()).status).toBe("ready");
    expect((await focus.refresh()).status).toBe("disposed");
  });



  it("preserves duplicate chapter labels as an exact ordinal in the application projection", async () => {
    const store = new MemoryUnitProgressStore();
    const manifest = getHoidReadingManifest("sawt");
    if (manifest.status !== "ready") throw new Error("Synthetic duplicate-label manifest unavailable");
    const unit = manifest.manifest.units.find(candidate =>
      candidate.chapterNumber === 12 && candidate.ordinal === 12,
    );
    if (!unit) throw new Error("Synthetic duplicate-label unit unavailable");
    const created = createHoidUnitProgressCursor("sawt", {
      chapterNumber: unit.chapterNumber,
      unitId: unit.id,
    });
    if (created.status !== "ready") throw new Error("Synthetic duplicate-label cursor unavailable");

    const writer = new HoidUnitProgressLedger(store, fixedNow);
    expect(await writer.setInitialCursor("sawt", created.cursor, 0, confirmed))
      .toMatchObject({ status: "ready" });

    const progress = new HoidUnitProgressCoordinator(store, fixedNow);
    const focus = new HoidExactUnitReadingFocusCoordinator(progress);
    expect(await focus.refresh()).toMatchObject({
      status: "ready",
      focus: {
        bookId: "sawt",
        currentUnit: {
          chapterNumber: 12,
          ordinal: 12,
          labelAmbiguous: true,
        },
        authorizationEffect: "none",
      },
    });
  });

  it("maps unknown catalogue selections to a closed invalid-selection state", async () => {
    const { focus } = await setup();
    expect(await focus.refresh("unknown-work")).toEqual({
      status: "unavailable",
      reason: "invalid-selection",
    });
  });

  it("does not expose progress details when no work has been started", async () => {
    const store = new MemoryUnitProgressStore();
    const progress = new HoidUnitProgressCoordinator(store, fixedNow);
    const focus = new HoidExactUnitReadingFocusCoordinator(progress);

    expect(await focus.refresh()).toEqual({
      status: "unavailable",
      reason: "no-active-work",
    });
  });
});
