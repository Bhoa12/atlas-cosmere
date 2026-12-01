import { isKnownHoidSource } from "./bibliography";
import { canonicalizeHoidAnswerBookScope, type HoidAnswerBookScope } from "./answerScope";
import {
  isHoidExactUnitReadingFocusCoordinator,
  type HoidExactUnitReadingFocusCoordinator,
  type HoidExactUnitReadingFocusCoordinatorSnapshot,
  type HoidExactUnitReadingFocusView,
} from "./exactUnitReadingFocusCoordinator";

export type HoidExactUnitConversationContext = Readonly<{
  schemaVersion: 1;
  kind: "hoid-exact-unit-conversation-context";
  scope: HoidAnswerBookScope;
  focus: Readonly<{
    bookId: string;
    title: string;
    status: "in-progress" | "completed";
    manifestCoverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter";
    numberedUnitCount: number;
    currentUnit: Readonly<{ chapterNumber: number; ordinal: number; labelAmbiguous: boolean }> | null;
    completedThroughOrdinal: number | null;
    completedThroughChapter: number | null;
    completedThroughEntireWork: boolean;
  }>;
  authorizationEffect: "none";
}>;

export type HoidExactUnitConversationContextSessionSnapshot =
  | Readonly<{ status: "idle" }>
  | Readonly<{ status: "refreshing" }>
  | Readonly<{ status: "ready"; context: HoidExactUnitConversationContext }>
  | Readonly<{ status: "stale"; reason: "progress-changed" | "focus-replaced" }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-selection" | "progress-unavailable" | "invalid-progress" |
        "no-active-work" | "selected-work-not-active" | "chapter-structure-unavailable" |
        "selection-required" | "coordinator-disposed";
    }>
  | Readonly<{ status: "disposed" }>;

export type HoidExactUnitConversationTurn = Readonly<{
  schemaVersion: 1;
  kind: "hoid-exact-unit-conversation-turn";
  context: HoidExactUnitConversationContext;
}>;

export type HoidExactUnitConversationTurnValidation =
  | Readonly<{ status: "ready"; context: HoidExactUnitConversationContext }>
  | Readonly<{ status: "withheld"; reason: "invalid-turn" | "stale-progress" |
      "session-disposed" | "scope-mismatch" | "focus-unavailable" }>;

export type HoidExactUnitConversationContextListener = () => void;
export type HoidExactUnitConversationContextSessionCreation =
  | Readonly<{ status: "ready"; session: HoidExactUnitConversationContextSession }>
  | Readonly<{ status: "unavailable"; reason: "invalid-coordinator" | "invalid-selection" }>;
export type HoidExactUnitConversationTurnPreparation =
  | Readonly<{ status: "ready"; turn: HoidExactUnitConversationTurn }>
  | Readonly<{ status: "withheld"; reason: "session-not-ready" | "session-disposed" | "stale-progress" }>;

type FocusUnavailableSnapshot = Extract<HoidExactUnitReadingFocusCoordinatorSnapshot, { status: "unavailable" }>;
type TurnState = Readonly<{
  session: HoidExactUnitConversationContextSession;
  focusSnapshot: Extract<HoidExactUnitReadingFocusCoordinatorSnapshot, { status: "ready" }>;
  generation: number;
}>;

const SESSIONS = new WeakSet<object>();
const TURNS = new WeakMap<object, TurnState>();
const TURN_BRAND = new WeakSet<object>();

function projectContext(focus: HoidExactUnitReadingFocusView): HoidExactUnitConversationContext | null {
  const scope = canonicalizeHoidAnswerBookScope({ mode: "single-work", bookIds: [focus.bookId] });
  if (!scope) return null;
  return Object.freeze({
    schemaVersion: 1,
    kind: "hoid-exact-unit-conversation-context",
    scope,
    focus: Object.freeze({
      bookId: focus.bookId,
      title: focus.title,
      status: focus.status,
      manifestCoverage: focus.manifestCoverage,
      numberedUnitCount: focus.numberedUnitCount,
      currentUnit: focus.currentUnit === null ? null : Object.freeze({
        chapterNumber: focus.currentUnit.chapterNumber,
        ordinal: focus.currentUnit.ordinal,
        labelAmbiguous: focus.currentUnit.labelAmbiguous,
      }),
      completedThroughOrdinal: focus.completedThroughOrdinal,
      completedThroughChapter: focus.completedThroughChapter,
      completedThroughEntireWork: focus.completedThroughEntireWork,
    }),
    authorizationEffect: "none",
  });
}

function mapUnavailable(snapshot: FocusUnavailableSnapshot): Extract<
  HoidExactUnitConversationContextSessionSnapshot, { status: "unavailable" }
>["reason"] {
  switch (snapshot.reason) {
    case "progress-unavailable": return "progress-unavailable";
    case "invalid-selection": return "invalid-selection";
    case "invalid-progress": return "invalid-progress";
    case "no-active-work": return "no-active-work";
    case "selected-work-not-active": return "selected-work-not-active";
    case "chapter-structure-unavailable": return "chapter-structure-unavailable";
  }
}

function preparationFailure(snapshot: HoidExactUnitConversationContextSessionSnapshot):
  Extract<HoidExactUnitConversationTurnPreparation, { status: "withheld" }>["reason"] {
  if (snapshot.status === "disposed") return "session-disposed";
  if (snapshot.status === "stale") return "stale-progress";
  return "session-not-ready";
}

/**
 * One conversation session is pinned to one explicitly selected work.
 * Refresh before each new turn; progress changes and focus replacement revoke
 * every outstanding turn capability. This session never owns the shared runtime.
 */
export class HoidExactUnitConversationContextSession {
  private snapshot: HoidExactUnitConversationContextSessionSnapshot = Object.freeze({ status: "idle" });
  private readonly listeners = new Set<HoidExactUnitConversationContextListener>();
  private readonly unsubscribeFocus: () => void;
  private requestId = 0;
  private generation = 0;
  private boundFocusSnapshot: Extract<HoidExactUnitReadingFocusCoordinatorSnapshot, { status: "ready" }> | null = null;
  private disposed = false;

  private readonly coordinator: HoidExactUnitReadingFocusCoordinator;
  private readonly selectedBookId: string;

  constructor(coordinatorInput: unknown, selectedBookIdInput: unknown) {
    if (!isHoidExactUnitReadingFocusCoordinator(coordinatorInput) ||
      typeof selectedBookIdInput !== "string" ||
      selectedBookIdInput.length === 0 ||
      selectedBookIdInput !== selectedBookIdInput.trim() ||
      !isKnownHoidSource(selectedBookIdInput)) {
      throw new TypeError("Invalid exact-unit conversation context session configuration");
    }
    this.coordinator = coordinatorInput;
    this.selectedBookId = selectedBookIdInput;
    SESSIONS.add(this);
    this.unsubscribeFocus = this.coordinator.subscribe(() => this.onFocusChange());
  }

  getSnapshot(): HoidExactUnitConversationContextSessionSnapshot { return this.snapshot; }

  subscribe(listener: HoidExactUnitConversationContextListener): () => void {
    if (this.disposed || typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  /** Re-read durable progress and bind the next turn to the selected exact-unit focus. */
  async refresh(): Promise<HoidExactUnitConversationContextSessionSnapshot> {
    if (this.disposed) return this.snapshot;
    const requestId = ++this.requestId;
    this.generation += 1;
    this.boundFocusSnapshot = null;
    this.publish(Object.freeze({ status: "refreshing" }));

    let result: HoidExactUnitReadingFocusCoordinatorSnapshot;
    try {
      result = await this.coordinator.refresh(this.selectedBookId);
    } catch {
      if (this.disposed || requestId !== this.requestId) return this.snapshot;
      const unavailable = Object.freeze({ status: "unavailable" as const, reason: "progress-unavailable" as const });
      this.publish(unavailable);
      return unavailable;
    }

    if (this.disposed || requestId !== this.requestId) return this.snapshot;
    if (this.coordinator.getSnapshot() !== result) {
      const stale = Object.freeze({ status: "stale" as const, reason: "focus-replaced" as const });
      this.publish(stale);
      return stale;
    }

    if (result.status === "ready") {
      if (result.focus.bookId !== this.selectedBookId) {
        const unavailable = Object.freeze({ status: "unavailable" as const, reason: "selected-work-not-active" as const });
        this.publish(unavailable);
        return unavailable;
      }
      const context = projectContext(result.focus);
      if (!context) {
        const unavailable = Object.freeze({ status: "unavailable" as const, reason: "invalid-selection" as const });
        this.publish(unavailable);
        return unavailable;
      }
      this.boundFocusSnapshot = result;
      const ready = Object.freeze({ status: "ready" as const, context });
      this.publish(ready);
      return ready;
    }

    if (result.status === "stale") {
      const stale = Object.freeze({ status: "stale" as const, reason: "progress-changed" as const });
      this.publish(stale);
      return stale;
    }
    if (result.status === "disposed") {
      const unavailable = Object.freeze({ status: "unavailable" as const, reason: "coordinator-disposed" as const });
      this.publish(unavailable);
      return unavailable;
    }
    if (result.status === "selection-required") {
      const unavailable = Object.freeze({ status: "unavailable" as const, reason: "selection-required" as const });
      this.publish(unavailable);
      return unavailable;
    }
    if (result.status === "unavailable") {
      const unavailable = Object.freeze({ status: "unavailable" as const, reason: mapUnavailable(result) });
      this.publish(unavailable);
      return unavailable;
    }
    const unavailable = Object.freeze({ status: "unavailable" as const, reason: "progress-unavailable" as const });
    this.publish(unavailable);
    return unavailable;
  }

  /** Mint a one-turn capability only after a successful durable refresh. */
  prepareTurn(): HoidExactUnitConversationTurnPreparation {
    if (this.disposed) return Object.freeze({ status: "withheld", reason: "session-disposed" });
    if (this.snapshot.status !== "ready" || !this.boundFocusSnapshot) {
      return Object.freeze({ status: "withheld", reason: preparationFailure(this.snapshot) });
    }
    if (this.coordinator.getSnapshot() !== this.boundFocusSnapshot) {
      this.invalidate("focus-replaced");
      return Object.freeze({ status: "withheld", reason: "stale-progress" });
    }
    const turn: HoidExactUnitConversationTurn = Object.freeze({
      schemaVersion: 1,
      kind: "hoid-exact-unit-conversation-turn",
      context: this.snapshot.context,
    });
    TURN_BRAND.add(turn as object);
    TURNS.set(turn as object, Object.freeze({
      session: this,
      focusSnapshot: this.boundFocusSnapshot,
      generation: this.generation,
    }));
    return Object.freeze({ status: "ready", turn });
  }

  /** Validate a follow-up against the same session, selected work and focus generation. */
  validateTurn(value: unknown, requestedBookId?: string): HoidExactUnitConversationTurnValidation {
    if (this.disposed) return Object.freeze({ status: "withheld", reason: "session-disposed" });
    if (value === null || typeof value !== "object" || !TURN_BRAND.has(value as object)) {
      return Object.freeze({ status: "withheld", reason: "invalid-turn" });
    }
    const state = TURNS.get(value as object);
    if (!state || state.session !== this) return Object.freeze({ status: "withheld", reason: "invalid-turn" });
    if (requestedBookId !== undefined &&
      (typeof requestedBookId !== "string" || requestedBookId !== this.selectedBookId)) {
      return Object.freeze({ status: "withheld", reason: "scope-mismatch" });
    }
    const turn = value as HoidExactUnitConversationTurn;
    if (
      state.generation !== this.generation ||
      state.focusSnapshot !== this.boundFocusSnapshot ||
      this.coordinator.getSnapshot() !== state.focusSnapshot ||
      this.snapshot.status !== "ready" ||
      this.snapshot.context !== turn.context
    ) return Object.freeze({ status: "withheld", reason: "stale-progress" });
    return Object.freeze({ status: "ready", context: this.snapshot.context });
  }

  /** Release this session's subscription without disposing the shared focus coordinator. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.requestId += 1;
    this.generation += 1;
    this.boundFocusSnapshot = null;
    this.unsubscribeFocus();
    this.publish(Object.freeze({ status: "disposed" }));
    this.listeners.clear();
  }

  private onFocusChange(): void {
    if (this.disposed) return;
    const current = this.coordinator.getSnapshot();
    if (current.status === "refreshing") {
      if (this.snapshot.status === "ready") this.invalidate("focus-replaced");
      return;
    }
    if (current.status === "stale") {
      if (this.snapshot.status === "ready" || this.snapshot.status === "refreshing") {
        this.invalidate("progress-changed");
      }
      return;
    }
    if (current.status === "disposed") {
      this.invalidate("focus-replaced");
      return;
    }
    if (current.status === "ready" && this.boundFocusSnapshot && current !== this.boundFocusSnapshot) {
      this.invalidate("focus-replaced");
      return;
    }
    if (current.status === "unavailable" && this.snapshot.status === "ready") {
      this.invalidate("progress-changed");
    }
  }

  private invalidate(reason: "progress-changed" | "focus-replaced"): void {
    if (this.disposed) return;
    this.generation += 1;
    this.boundFocusSnapshot = null;
    this.publish(Object.freeze({ status: "stale", reason }));
  }

  private publish(snapshot: HoidExactUnitConversationContextSessionSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of [...this.listeners]) {
      try { listener(); } catch { /* Observers cannot change authorization. */ }
    }
  }

}

export function createHoidExactUnitConversationContextSession(
  coordinatorInput: unknown,
  selectedBookIdInput: unknown,
): HoidExactUnitConversationContextSessionCreation {
  if (!isHoidExactUnitReadingFocusCoordinator(coordinatorInput)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-coordinator" });
  }
  if (typeof selectedBookIdInput !== "string" || selectedBookIdInput.length === 0 ||
    selectedBookIdInput !== selectedBookIdInput.trim() || !isKnownHoidSource(selectedBookIdInput)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-selection" });
  }
  const session = new HoidExactUnitConversationContextSession(coordinatorInput, selectedBookIdInput);
  return Object.freeze({ status: "ready", session });
}

export function isHoidExactUnitConversationContextSession(
  value: unknown,
): value is HoidExactUnitConversationContextSession {
  try { return value !== null && typeof value === "object" && SESSIONS.has(value as object); }
  catch { return false; }
}
