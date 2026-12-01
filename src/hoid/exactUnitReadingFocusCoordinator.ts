import {
  resolveHoidExactUnitReadingFocus,
  type HoidExactUnitReadingFocus,
  type HoidExactUnitReadingFocusChoice,
} from "./exactUnitReadingFocus";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";

export type HoidExactUnitReadingFocusView = Readonly<{
  bookId: string;
  title: string;
  status: "in-progress" | "completed";
  manifestCoverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter";
  numberedUnitCount: number;
  currentUnit: Readonly<{
    chapterNumber: number;
    ordinal: number;
    labelAmbiguous: boolean;
  }> | null;
  completedThroughOrdinal: number | null;
  completedThroughChapter: number | null;
  completedThroughEntireWork: boolean;
  authorizationEffect: "none";
}>;

export type HoidExactUnitReadingFocusChoiceView = Readonly<{
  bookId: string;
  title: string;
  status: "in-progress" | "completed";
  currentChapter: number | null;
  currentOrdinal: number | null;
  chapterLabelAmbiguous: boolean;
  completedThroughOrdinal: number | null;
  chapterTracking: "verified" | "partial";
}>;

export type HoidExactUnitReadingFocusCoordinatorSnapshot =
  | Readonly<{ status: "idle" }>
  | Readonly<{ status: "refreshing" }>
  | Readonly<{ status: "ready"; focus: HoidExactUnitReadingFocusView }>
  | Readonly<{
      status: "selection-required";
      choices: readonly HoidExactUnitReadingFocusChoiceView[];
    }>
  | Readonly<{
      status: "stale";
      reason: "progress-changed" | "snapshot-mismatch";
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "progress-unavailable"
        | "invalid-selection"
        | "invalid-progress"
        | "no-active-work"
        | "selected-work-not-active"
        | "chapter-structure-unavailable";
    }>
  | Readonly<{ status: "disposed" }>;

export type HoidExactUnitReadingFocusListener = () => void;

const FOCUS_COORDINATORS = new WeakSet<object>();

function projectFocus(focus: HoidExactUnitReadingFocus): HoidExactUnitReadingFocusView {
  return Object.freeze({
    bookId: focus.bookId,
    title: focus.title,
    status: focus.status,
    manifestCoverage: focus.manifestCoverage,
    numberedUnitCount: focus.numberedUnitCount,
    currentUnit: focus.currentUnit === null
      ? null
      : Object.freeze({
          chapterNumber: focus.currentUnit.chapterNumber,
          ordinal: focus.currentUnit.ordinal,
          labelAmbiguous: focus.currentUnit.labelAmbiguous,
        }),
    completedThroughOrdinal: focus.completedThroughOrdinal,
    completedThroughChapter: focus.completedThroughChapter,
    completedThroughEntireWork: focus.completedThroughEntireWork,
    authorizationEffect: "none",
  });
}

function projectChoice(
  choice: HoidExactUnitReadingFocusChoice,
): HoidExactUnitReadingFocusChoiceView {
  return Object.freeze({
    bookId: choice.bookId,
    title: choice.title,
    status: choice.status,
    currentChapter: choice.currentChapter,
    currentOrdinal: choice.currentOrdinal,
    chapterLabelAmbiguous: choice.chapterLabelAmbiguous,
    completedThroughOrdinal: choice.completedThroughOrdinal,
    chapterTracking: choice.chapterTracking,
  });
}

/**
 * Application-facing, provider-neutral coordinator for exact-unit reading
 * focus. It owns no persistence and never grants narrative authorization.
 *
 * A refresh always reloads the durable v3 coordinator before resolving focus.
 * Progress-change events immediately clear any previously displayed focus;
 * consumers must refresh again before using a new context.
 */
export class HoidExactUnitReadingFocusCoordinator {
  private snapshot: HoidExactUnitReadingFocusCoordinatorSnapshot =
    Object.freeze({ status: "idle" });
  private readonly listeners = new Set<HoidExactUnitReadingFocusListener>();
  private readonly unsubscribeProgress: () => void;
  private requestId = 0;
  private disposed = false;

  constructor(private readonly progress: HoidUnitProgressCoordinator) {
    FOCUS_COORDINATORS.add(this);
    this.unsubscribeProgress = progress.subscribe(() => {
      if (this.disposed) return;
      if (
        this.snapshot.status === "ready" ||
        this.snapshot.status === "selection-required"
      ) {
        this.publish(Object.freeze({
          status: "stale",
          reason: "progress-changed",
        }));
      }
    });
  }

  getSnapshot(): HoidExactUnitReadingFocusCoordinatorSnapshot {
    return this.snapshot;
  }

  subscribe(listener: HoidExactUnitReadingFocusListener): () => void {
    if (this.disposed || typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  /**
   * Refresh durable progress and resolve one work. If several works are active,
   * selectedBookId is mandatory; array order is never used as a default.
   */
  async refresh(
    selectedBookId?: string,
  ): Promise<HoidExactUnitReadingFocusCoordinatorSnapshot> {
    if (this.disposed) return this.snapshot;
    const requestId = ++this.requestId;
    if (
      selectedBookId !== undefined &&
      (typeof selectedBookId !== "string" ||
        selectedBookId.length === 0 ||
        selectedBookId !== selectedBookId.trim())
    ) {
      const unavailable = Object.freeze({
        status: "unavailable" as const,
        reason: "invalid-selection" as const,
      });
      this.publish(unavailable);
      return unavailable;
    }

    this.publish(Object.freeze({ status: "refreshing" }));

    let result: Awaited<ReturnType<HoidUnitProgressCoordinator["refresh"]>>;
    try {
      result = await this.progress.refresh();
    } catch {
      if (this.disposed || requestId !== this.requestId) return this.snapshot;
      const unavailable = Object.freeze({
        status: "unavailable" as const,
        reason: "progress-unavailable" as const,
      });
      this.publish(unavailable);
      return unavailable;
    }

    if (this.disposed || requestId !== this.requestId) return this.snapshot;
    if (result.status !== "ready") {
      const unavailable = Object.freeze({
        status: "unavailable" as const,
        reason: "progress-unavailable" as const,
      });
      this.publish(unavailable);
      return unavailable;
    }

    // A listener can invalidate the focus between the durable read and this
    // projection. Accept only the exact snapshot still owned by the source.
    if (this.progress.getSnapshot() !== result.snapshot) {
      const stale = Object.freeze({
        status: "stale" as const,
        reason: "snapshot-mismatch" as const,
      });
      this.publish(stale);
      return stale;
    }

    const resolution = resolveHoidExactUnitReadingFocus(
      selectedBookId === undefined
        ? { progress: result.snapshot }
        : { progress: result.snapshot, selectedBookId },
    );

    if (resolution.status === "ready") {
      const ready = Object.freeze({
        status: "ready" as const,
        focus: projectFocus(resolution.focus),
      });
      this.publish(ready);
      return ready;
    }

    if (resolution.status === "selection-required") {
      const selectionRequired = Object.freeze({
        status: "selection-required" as const,
        choices: Object.freeze(resolution.choices.map(projectChoice)),
      });
      this.publish(selectionRequired);
      return selectionRequired;
    }

    const unavailable = Object.freeze({
      status: "unavailable" as const,
      reason: resolution.reason === "invalid-request"
        ? "invalid-selection" as const
        : resolution.reason,
    });
    this.publish(unavailable);
    return unavailable;
  }

  /** Dispose this view coordinator without disposing the shared progress owner. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.requestId += 1;
    this.unsubscribeProgress();
    this.publish(Object.freeze({ status: "disposed" }));
    this.listeners.clear();
  }

  private publish(
    snapshot: HoidExactUnitReadingFocusCoordinatorSnapshot,
  ): void {
    this.snapshot = snapshot;
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        // Observers cannot change the progress or spoiler decision.
      }
    }
  }
}

export function createHoidExactUnitReadingFocusCoordinator(
  progress: HoidUnitProgressCoordinator,
): HoidExactUnitReadingFocusCoordinator {
  return new HoidExactUnitReadingFocusCoordinator(progress);
}


/** Runtime brand used by conversation adapters; structural lookalikes are rejected. */
export function isHoidExactUnitReadingFocusCoordinator(value: unknown): value is HoidExactUnitReadingFocusCoordinator {
  try { return value !== null && typeof value === "object" && FOCUS_COORDINATORS.has(value as object); }
  catch { return false; }
}
