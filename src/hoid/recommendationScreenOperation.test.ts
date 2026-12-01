import { describe, expect, it, vi } from "vitest";
import { HoidOperationCancelledError } from "./abortableOperation";
import { awaitHoidSessionOperation } from "./sessionOperation";
import { createHoidRecommendationRequestSession } from "./recommendationRequestSession";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("screen recommendation navigation cancellation", () => {
  it("discards a late curated-path host presentation after cancellation", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a curated-path ticket");
    const pendingHostPresentation = deferred<Readonly<{ status: "ready"; id: string }>>();
    const present = vi.fn((_signal: AbortSignal) => pendingHostPresentation.promise);
    const commit = vi.fn();

    const task = (async () => {
      try {
        const result = await awaitHoidSessionOperation(
          session,
          ticket,
          () => present(ticket.signal),
        );
        if (session.isCurrent(ticket)) commit(result);
      } catch (error) {
        if (session.isCurrent(ticket)) throw error;
      }
    })();

    expect(present).toHaveBeenCalledWith(ticket.signal);
    expect(session.cancelCurrent()).toBe(true);
    await expect(task).resolves.toBeUndefined();
    expect(commit).not.toHaveBeenCalled();

    pendingHostPresentation.resolve(Object.freeze({ status: "ready", id: "late-curated-path" }));
    await Promise.resolve();
    expect(commit).not.toHaveBeenCalled();
  });

  it("does not commit a reader-open acknowledgement after progress invalidates navigation", async () => {
    const session = createHoidRecommendationRequestSession();
    const oldTicket = session.begin();
    if (!oldTicket) throw new Error("Expected a reader-navigation ticket");
    const pendingOpen = deferred<Readonly<{ status: "opened"; chapter: number }>>();
    const open = vi.fn(() => pendingOpen.promise);
    const commit = vi.fn();

    const task = (async () => {
      try {
        const result = await awaitHoidSessionOperation(session, oldTicket, open);
        if (session.isCurrent(oldTicket)) commit(result);
      } catch (error) {
        if (session.isCurrent(oldTicket)) throw error;
      }
    })();

    session.invalidate();
    const nextTicket = session.begin();
    if (!nextTicket) throw new Error("Expected a new reader-navigation ticket");
    await expect(task).resolves.toBeUndefined();
    expect(oldTicket.signal.aborted).toBe(true);
    expect(session.isCurrent(nextTicket)).toBe(true);

    pendingOpen.resolve(Object.freeze({ status: "opened", chapter: 21 }));
    await Promise.resolve();
    expect(commit).not.toHaveBeenCalled();
  });

  it("does not allow a curated-path ticket to authorize reader navigation", async () => {
    const curatedSession = createHoidRecommendationRequestSession();
    const readerSession = createHoidRecommendationRequestSession();
    const curatedTicket = curatedSession.begin();
    if (!curatedTicket) throw new Error("Expected a curated-path ticket");
    const readerOperation = vi.fn(async () => "must not open");

    await expect(
      awaitHoidSessionOperation(readerSession, curatedTicket, readerOperation),
    ).rejects.toBeInstanceOf(HoidOperationCancelledError);

    expect(readerOperation).not.toHaveBeenCalled();
    expect(curatedSession.isCurrent(curatedTicket)).toBe(true);
  });

  it("observes a late reader failure after navigation cancellation", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a reader-navigation ticket");
    const pendingOpen = deferred<string>();
    const open = vi.fn(() => pendingOpen.promise);

    const task = awaitHoidSessionOperation(session, ticket, open);
    session.cancelCurrent();
    await expect(task).rejects.toBeInstanceOf(HoidOperationCancelledError);

    pendingOpen.reject(new Error("late local reader failure"));
    await Promise.resolve();
    await Promise.resolve();
  });
});
