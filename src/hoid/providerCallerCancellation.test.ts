import { describe, expect, it, vi } from "vitest";
import { HoidService } from "./HoidService";
import {
  HoidPipeline,
  type ContextualHoidProvider,
  type EvidenceBoundHoidProvider,
} from "./pipeline";
import type { HoidProvider } from "./types";

const REQUEST = Object.freeze({
  question: "Pregunta sintética segura.",
  reading: Object.freeze([]),
});

describe("caller cancellation across compatibility answer APIs", () => {
  it("does not dispatch HoidService when the caller is already cancelled", async () => {
    const caller = new AbortController();
    caller.abort();
    const provider: HoidProvider = { answer: vi.fn(async () => "must not run") };

    const result = await new HoidService(provider).answer(REQUEST, { signal: caller.signal });

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(provider.answer).not.toHaveBeenCalled();
  });

  it("does not dispatch HoidPipeline when the caller is already cancelled", async () => {
    const caller = new AbortController();
    caller.abort();
    const provider: HoidProvider = { answer: vi.fn(async () => "must not run") };

    const result = await new HoidPipeline(provider, []).answer(REQUEST, { signal: caller.signal });

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(provider.answer).not.toHaveBeenCalled();
  });

  it("forwards caller cancellation through HoidService and discards late text", async () => {
    const caller = new AbortController();
    let providerSignal: AbortSignal | undefined;
    let resolveLate: ((value: string) => void) | undefined;
    const provider: HoidProvider = {
      answer: vi.fn((_request, invocation) => {
        providerSignal = invocation?.signal;
        return new Promise<string>(resolve => { resolveLate = resolve; });
      }),
    };

    const pending = new HoidService(provider).answer(REQUEST, { signal: caller.signal });
    await vi.waitFor(() => expect(provider.answer).toHaveBeenCalledTimes(1));
    expect(providerSignal).toBeDefined();
    expect(providerSignal).not.toBe(caller.signal);

    caller.abort();
    const result = await pending;

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(providerSignal?.aborted).toBe(true);
    resolveLate?.("RESPUESTA_TARDÍA_NO_PRESENTABLE");
    await Promise.resolve();
    expect(result.text).not.toContain("RESPUESTA_TARDÍA_NO_PRESENTABLE");
  });

  it("forwards caller cancellation through the legacy HoidPipeline provider", async () => {
    const caller = new AbortController();
    let providerSignal: AbortSignal | undefined;
    let resolveLate: ((value: string) => void) | undefined;
    const provider: HoidProvider = {
      answer: vi.fn((_request, invocation) => {
        providerSignal = invocation?.signal;
        return new Promise<string>(resolve => { resolveLate = resolve; });
      }),
    };

    const pending = new HoidPipeline(provider, []).answer(REQUEST, { signal: caller.signal });
    await vi.waitFor(() => expect(provider.answer).toHaveBeenCalledTimes(1));
    caller.abort();
    const result = await pending;

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(providerSignal?.aborted).toBe(true);
    resolveLate?.("RESPUESTA_TARDÍA_NO_PRESENTABLE");
    await Promise.resolve();
    expect(result.text).not.toContain("RESPUESTA_TARDÍA_NO_PRESENTABLE");
  });

  it("forwards caller cancellation through the contextual HoidPipeline provider", async () => {
    const caller = new AbortController();
    let providerSignal: AbortSignal | undefined;
    let resolveLate: ((value: string) => void) | undefined;
    const provider: ContextualHoidProvider = {
      answer: vi.fn(async () => "legacy path must not run"),
      answerWithContext: vi.fn((_request, _context, invocation) => {
        providerSignal = invocation?.signal;
        return new Promise<string>(resolve => { resolveLate = resolve; });
      }),
    };

    const pending = new HoidPipeline(provider, []).answer(REQUEST, { signal: caller.signal });
    await vi.waitFor(() => expect(provider.answerWithContext).toHaveBeenCalledTimes(1));
    caller.abort();
    const result = await pending;

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(providerSignal?.aborted).toBe(true);
    expect(provider.answer).not.toHaveBeenCalled();
    resolveLate?.("RESPUESTA_TARDÍA_NO_PRESENTABLE");
    await Promise.resolve();
    expect(result.text).not.toContain("RESPUESTA_TARDÍA_NO_PRESENTABLE");
  });

  it("forwards caller cancellation through the evidence-bound HoidPipeline provider", async () => {
    const caller = new AbortController();
    let providerSignal: AbortSignal | undefined;
    let resolveLate: ((value: readonly { text: string; evidenceIds: readonly string[] }[]) => void) | undefined;
    const provider: EvidenceBoundHoidProvider = {
      answerWithEvidence: vi.fn((_request, _context, invocation) => {
        providerSignal = invocation?.signal;
        return new Promise<readonly { text: string; evidenceIds: readonly string[] }[]>(resolve => {
          resolveLate = resolve;
        });
      }),
    };

    const pending = new HoidPipeline(provider, []).answer(REQUEST, { signal: caller.signal });
    await vi.waitFor(() => expect(provider.answerWithEvidence).toHaveBeenCalledTimes(1));
    caller.abort();
    const result = await pending;

    expect(result).toMatchObject({ blocked: false, reason: "request-cancelled" });
    expect(providerSignal?.aborted).toBe(true);
    resolveLate?.([]);
    await Promise.resolve();
    expect(result.reason).toBe("request-cancelled");
  });
});
