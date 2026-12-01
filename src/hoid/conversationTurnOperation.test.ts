import { describe, expect, it, vi } from "vitest";
import { HoidOperationCancelledError } from "./abortableOperation";
import { createHoidConversationTurnSession } from "./conversationTurnSession";
import { awaitHoidConversationTurnOperation } from "./conversationTurnOperation";

describe("screen-owned conversation turn operations", () => {
  it("returns a value only while the exact ticket remains current", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    const operation = vi.fn(async () => "verified result");

    await expect(
      awaitHoidConversationTurnOperation(session, ticket, operation),
    ).resolves.toBe("verified result");

    expect(operation).toHaveBeenCalledTimes(1);
    expect(session.isCurrent(ticket)).toBe(true);
  });

  it("settles immediately when the reader cancels a non-cooperative operation", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    let resolveLate: ((value: string) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>(resolve => {
      resolveLate = resolve;
    }));

    const pending = awaitHoidConversationTurnOperation(session, ticket, operation);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(session.cancelCurrent()).toBe(true);

    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);
    // cancelCurrent deliberately retains ticket identity so the UI can commit
    // one cancellation notice; the aborted signal still makes work non-current.
    expect(session.isCurrent(ticket)).toBe(true);
    expect(ticket.signal.aborted).toBe(true);

    resolveLate?.("late result must be ignored");
    await Promise.resolve();
  });

  it("does not dispatch when the current ticket was cancelled before the operation", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    session.cancelCurrent();
    const operation = vi.fn(async () => "must not run");

    await expect(
      awaitHoidConversationTurnOperation(session, ticket, operation),
    ).rejects.toBeInstanceOf(HoidOperationCancelledError);

    expect(session.isCurrent(ticket)).toBe(true);
    expect(ticket.signal.aborted).toBe(true);
    expect(operation).not.toHaveBeenCalled();
  });

  it("does not dispatch when the ticket was invalidated before the operation", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    session.invalidate();
    const operation = vi.fn(async () => "must not run");

    await expect(
      awaitHoidConversationTurnOperation(session, ticket, operation),
    ).rejects.toBeInstanceOf(HoidOperationCancelledError);

    expect(operation).not.toHaveBeenCalled();
  });

  it("settles an older operation when a newer turn supersedes its ticket", async () => {
    const session = createHoidConversationTurnSession();
    const olderTicket = session.begin();
    let resolveLate: ((value: string) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>(resolve => {
      resolveLate = resolve;
    }));

    const pending = awaitHoidConversationTurnOperation(session, olderTicket, operation);
    const newerTicket = session.begin();

    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);
    expect(olderTicket.signal.aborted).toBe(true);
    expect(session.isCurrent(olderTicket)).toBe(false);
    expect(session.isCurrent(newerTicket)).toBe(true);

    resolveLate?.("superseded result must be ignored");
    await Promise.resolve();
  });

  it("observes a late rejection after cancellation instead of leaking it", async () => {
    const session = createHoidConversationTurnSession();
    const ticket = session.begin();
    let rejectLate: ((error: Error) => void) | undefined;
    const operation = vi.fn(() => new Promise<string>((_resolve, reject) => {
      rejectLate = reject;
    }));

    const pending = awaitHoidConversationTurnOperation(session, ticket, operation);
    session.cancelCurrent();
    await expect(pending).rejects.toBeInstanceOf(HoidOperationCancelledError);

    rejectLate?.(new Error("late adapter rejection"));
    await Promise.resolve();
    await Promise.resolve();
  });
});
