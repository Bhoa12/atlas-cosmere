import { describe, expect, it } from "vitest";
import { HoidOperationCancelledError } from "./abortableOperation";
import { awaitHoidSessionOperation } from "./sessionOperation";
import {
  createHoidConversationRecoveryDecisionSession,
} from "./recoveryDecisionSession";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("Hoid conversation recovery decision session", () => {
  it("allows only the latest load or resume operation to commit", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const load = session.begin("load");
    expect(session.isCurrent(load)).toBe(true);

    const resume = session.begin("resume");
    expect(resume.generation).toBeGreaterThan(load.generation);
    expect(session.isCurrent(load)).toBe(false);
    expect(session.isCurrent(resume)).toBe(true);
  });

  it("invalidates an in-flight resume when the reader dismisses recovery", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const resume = session.begin("resume");

    session.invalidate();

    expect(session.isCurrent(resume)).toBe(false);
    expect(session.currentGeneration()).toBe(resume.generation + 1);
  });

  it("does not allow a forged structural ticket to acquire authority", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const ticket = session.begin("load");
    const forged = Object.freeze({ ...ticket });

    expect(forged).toEqual(ticket);
    expect(forged).not.toBe(ticket);
    expect(session.isCurrent(forged)).toBe(false);
    expect(session.isCurrent(ticket)).toBe(true);
  });

  it("does not accept a ticket issued by another mounted screen", () => {
    const first = createHoidConversationRecoveryDecisionSession();
    const second = createHoidConversationRecoveryDecisionSession();
    const ticket = first.begin("resume");

    expect(first.isCurrent(ticket)).toBe(true);
    expect(second.isCurrent(ticket)).toBe(false);
  });

  it("never revives an older ticket after multiple decisions", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const first = session.begin("load");
    session.invalidate();
    const second = session.begin("resume");
    session.invalidate();
    const third = session.begin("load");

    expect(session.isCurrent(first)).toBe(false);
    expect(session.isCurrent(second)).toBe(false);
    expect(session.isCurrent(third)).toBe(true);
    expect(third.generation).toBeGreaterThan(second.generation);
  });

  it("rejects unsupported runtime kinds without advancing the generation", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const before = session.currentGeneration();

    expect(() => session.begin("restore" as "load")).toThrow(TypeError);
    expect(session.currentGeneration()).toBe(before);
  });

  it("rejects primitive and null values as tickets", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    session.begin("load");

    expect(session.isCurrent(null)).toBe(false);
    expect(session.isCurrent(1)).toBe(false);
    expect(session.isCurrent("ticket")).toBe(false);
  });
  it("aborts the previous signal when a newer recovery decision begins", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const load = session.begin("load");
    const resume = session.begin("resume");

    expect(load.signal.aborted).toBe(true);
    expect(resume.signal.aborted).toBe(false);
    expect(session.isCurrent(load)).toBe(false);
    expect(session.isCurrent(resume)).toBe(true);
  });

  it("aborts the active signal when the screen invalidates recovery", () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const resume = session.begin("resume");

    session.invalidate();

    expect(resume.signal.aborted).toBe(true);
    expect(session.isCurrent(resume)).toBe(false);
  });

  it("settles a non-cooperative recovery read promptly and observes its late rejection", async () => {
    const session = createHoidConversationRecoveryDecisionSession();
    const load = session.begin("load");
    const pendingRestore = deferred<string>();
    const restore = () => pendingRestore.promise;

    const operation = awaitHoidSessionOperation(session, load, restore);
    const resume = session.begin("resume");

    expect(load.signal.aborted).toBe(true);
    await expect(operation).rejects.toBeInstanceOf(HoidOperationCancelledError);
    expect(session.isCurrent(resume)).toBe(true);

    pendingRestore.reject(new Error("late recovery store failure"));
    await Promise.resolve();
    await Promise.resolve();
  });

});