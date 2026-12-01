import { describe, expect, it, vi } from "vitest";
import { HoidOperationCancelledError } from "./abortableOperation";
import { awaitHoidSessionOperation } from "./sessionOperation";
import { createHoidConversationTurnSession } from "./conversationTurnSession";
import { createHoidRecommendationRequestSession } from "./recommendationRequestSession";

describe("shared Hoid session operation boundary", () => {
  it("supports the exact-ticket conversation session contract", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    const operation = vi.fn(async () => "verified conversation result");

    await expect(
      awaitHoidSessionOperation(session, ticket, operation),
    ).resolves.toBe("verified conversation result");

    expect(operation).toHaveBeenCalledTimes(1);
    expect(session.isCurrent(ticket)).toBe(true);
  });

  it("supports the exact-ticket recommendation session contract", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a recommendation ticket");
    const operation = vi.fn(async () => "verified recommendation result");

    await expect(
      awaitHoidSessionOperation(session, ticket, operation),
    ).resolves.toBe("verified recommendation result");

    expect(operation).toHaveBeenCalledTimes(1);
    expect(session.isCurrent(ticket)).toBe(true);
  });

  it("does not dispatch when a recommendation ticket has already been cancelled", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a recommendation ticket");
    expect(session.cancelCurrent()).toBe(true);
    const operation = vi.fn(async () => "must not run");

    await expect(
      awaitHoidSessionOperation(session, ticket, operation),
    ).rejects.toBeInstanceOf(HoidOperationCancelledError);

    expect(operation).not.toHaveBeenCalled();
    expect(session.isCurrent(ticket)).toBe(false);
  });

  it("settles a non-cooperative recommendation operation immediately on cancellation", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a recommendation ticket");
    let resolveLate: ((value: string) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>(resolve => {
      resolveLate = resolve;
    }));

    const pending = awaitHoidSessionOperation(session, ticket, operation);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(session.cancelCurrent()).toBe(true);

    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);
    expect(session.isCurrent(ticket)).toBe(false);
    expect(ticket.signal.aborted).toBe(true);

    resolveLate?.("late recommendation must be discarded");
    await Promise.resolve();
  });

  it("does not let an invalidated recommendation request commit after a newer request begins", async () => {
    const session = createHoidRecommendationRequestSession();
    const previous = session.begin();
    if (!previous) throw new Error("Expected a previous recommendation ticket");
    let resolveLate: ((value: string) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>(resolve => {
      resolveLate = resolve;
    }));

    const pending = awaitHoidSessionOperation(session, previous, operation);
    session.invalidate();
    const current = session.begin();
    if (!current) throw new Error("Expected a current recommendation ticket");

    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);
    expect(previous.signal.aborted).toBe(true);
    expect(session.isCurrent(previous)).toBe(false);
    expect(session.isCurrent(current)).toBe(true);

    resolveLate?.("superseded recommendation must be discarded");
    await Promise.resolve();
  });

  it("does not inspect a forged ticket signal before the session rejects its identity", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    let getterCalls = 0;
    const forged = Object.defineProperty({}, "signal", {
      get: () => {
        getterCalls += 1;
        throw new Error("must not evaluate forged ticket accessors");
      },
    });

    await expect(
      awaitHoidSessionOperation(
        session,
        forged as unknown as typeof ticket,
        async () => "must not run",
      ),
    ).rejects.toBeInstanceOf(HoidOperationCancelledError);

    expect(getterCalls).toBe(0);
  });

  it("preserves synchronous adapter failures while the ticket is still current", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a recommendation ticket");
    const failure = new Error("synthetic adapter failure");

    await expect(
      awaitHoidSessionOperation(session, ticket, () => {
        throw failure;
      }),
    ).rejects.toBe(failure);

    expect(session.isCurrent(ticket)).toBe(true);
  });

  it("observes a late rejection after recommendation cancellation", async () => {
    const session = createHoidRecommendationRequestSession();
    const ticket = session.begin();
    if (!ticket) throw new Error("Expected a recommendation ticket");
    let rejectLate: ((error: Error) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>((_resolve, reject) => {
      rejectLate = reject;
    }));

    const pending = awaitHoidSessionOperation(session, ticket, operation);
    session.cancelCurrent();
    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);

    rejectLate?.(new Error("late recommendation adapter rejection"));
    await Promise.resolve();
    await Promise.resolve();
  });
});
