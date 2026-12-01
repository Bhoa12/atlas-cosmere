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

describe("Hoid provider deadline integration", () => {
  it("aborts the HoidService provider signal at timeout and discards late text", async () => {
    let signal: AbortSignal | undefined;
    let resolveLate: ((value: string) => void) | undefined;
    const provider: HoidProvider = {
      answer: vi.fn((_request, invocation) => {
        signal = invocation?.signal;
        return new Promise<string>(resolve => { resolveLate = resolve; });
      }),
    };

    const result = await new HoidService(provider, 5).answer(REQUEST);

    expect(result).toMatchObject({ blocked: false, reason: "provider-unavailable" });
    expect(signal?.aborted).toBe(true);
    resolveLate?.("RESPUESTA_TARDÍA_NO_PRESENTABLE");
    await Promise.resolve();
    expect(result.text).not.toContain("RESPUESTA_TARDÍA_NO_PRESENTABLE");
  });

  it("aborts the legacy HoidPipeline provider signal and discards late text", async () => {
    let signal: AbortSignal | undefined;
    let resolveLate: ((value: string) => void) | undefined;
    const provider: HoidProvider = {
      answer: vi.fn((_request, invocation) => {
        signal = invocation?.signal;
        return new Promise<string>(resolve => { resolveLate = resolve; });
      }),
    };

    const result = await new HoidPipeline(provider, [], 5).answer(REQUEST);

    expect(result).toMatchObject({ blocked: false, reason: "provider-unavailable" });
    expect(signal?.aborted).toBe(true);
    resolveLate?.("RESPUESTA_TARDÍA_NO_PRESENTABLE");
    await Promise.resolve();
    expect(result.text).not.toContain("RESPUESTA_TARDÍA_NO_PRESENTABLE");
  });

  it("passes the same deadline signal to contextual providers", async () => {
    let signal: AbortSignal | undefined;
    const provider = {
      answer: vi.fn(async () => "unused"),
      answerWithContext: vi.fn((_request, _context, invocation) => {
        signal = invocation?.signal;
        return new Promise<string>(() => {});
      }),
    } as unknown as ContextualHoidProvider;

    const result = await new HoidPipeline(provider, [], 5).answer(REQUEST);

    expect(result.reason).toBe("provider-unavailable");
    expect(signal?.aborted).toBe(true);
    expect(provider.answerWithContext).toHaveBeenCalledTimes(1);
    expect(provider.answer).not.toHaveBeenCalled();
  });

  it("passes the same deadline signal to evidence-bound providers", async () => {
    let signal: AbortSignal | undefined;
    const provider: EvidenceBoundHoidProvider = {
      answerWithEvidence: vi.fn((_request, _context, invocation) => {
        signal = invocation?.signal;
        return new Promise<readonly { text: string; evidenceIds: readonly string[] }[]>(() => {});
      }),
    };

    const result = await new HoidPipeline(provider, [], 5).answer(REQUEST);

    expect(result.reason).toBe("provider-unavailable");
    expect(signal?.aborted).toBe(true);
    expect(provider.answerWithEvidence).toHaveBeenCalledTimes(1);
  });

  it("does not dispatch HoidService providers when the configured deadline is invalid", async () => {
    const provider: HoidProvider = { answer: vi.fn(async () => "must not run") };
    const result = await new HoidService(provider, 0).answer(REQUEST);

    expect(result.reason).toBe("provider-unavailable");
    expect(provider.answer).not.toHaveBeenCalled();
  });

  it("does not dispatch HoidPipeline providers when the configured deadline is invalid", async () => {
    const provider: HoidProvider = { answer: vi.fn(async () => "must not run") };
    const result = await new HoidPipeline(provider, [], 0).answer(REQUEST);

    expect(result.reason).toBe("provider-unavailable");
    expect(provider.answer).not.toHaveBeenCalled();
  });
});
