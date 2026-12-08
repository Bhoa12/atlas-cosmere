import { describe, expect, it, vi } from "vitest";
import { runAnswerPipeline } from "./runAnswerPipeline.mjs";

function dependencies(overrides = {}) {
  return {
    resolveContext: vi.fn(async () => ({ ok: true, progressRevision: "r1" })),
    retrieve: vi.fn(async () => ({ ok: true, evidence: [{ id: "e1" }] })),
    authorizeEvidence: vi.fn(async ({ evidence }) => ({ ok: true, evidence })),
    draft: vi.fn(async () => ({ ok: true, claims: [{ id: "c1", evidenceIds: ["e1"] }] })),
    validateClaims: vi.fn(async () => ({ ok: true })),
    validateWorkScope: vi.fn(async () => ({ ok: true })),
    validateSemantics: vi.fn(async () => ({ ok: true })),
    publishAtomically: vi.fn(async () => ({ ok: true, result: "answer" })),
    ...overrides,
  };
}

describe("pipeline cancellation", () => {
  it("does not start resolution when already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const deps = dependencies();
    const result = await runAnswerPipeline({ prompt: "x" }, deps, { signal: controller.signal });
    expect(result).toMatchObject({ published: false, stage: "input", reason: "cancelled" });
    expect(deps.resolveContext).not.toHaveBeenCalled();
  });

  it("does not authorize evidence if retrieval aborts the invocation", async () => {
    const controller = new AbortController();
    const deps = dependencies({
      retrieve: vi.fn(async () => {
        controller.abort();
        return { ok: true, evidence: [{ id: "e1" }] };
      }),
    });
    const result = await runAnswerPipeline({ prompt: "x" }, deps, { signal: controller.signal });
    expect(result).toMatchObject({ published: false, stage: "retrieve", reason: "cancelled" });
    expect(deps.authorizeEvidence).not.toHaveBeenCalled();
    expect(deps.publishAtomically).not.toHaveBeenCalled();
  });

  it("does not publish if cancellation occurs during validation", async () => {
    const controller = new AbortController();
    const deps = dependencies({
      validateSemantics: vi.fn(async () => {
        controller.abort();
        return { ok: true };
      }),
    });
    const result = await runAnswerPipeline({ prompt: "x" }, deps, { signal: controller.signal });
    expect(result).toMatchObject({ published: false, stage: "validateSemantics", reason: "cancelled" });
    expect(deps.publishAtomically).not.toHaveBeenCalled();
  });

  it("passes the same signal to the publisher for cooperative cancellation", async () => {
    const controller = new AbortController();
    const deps = dependencies();
    await runAnswerPipeline({ prompt: "x" }, deps, { signal: controller.signal });
    expect(deps.publishAtomically.mock.calls[0][0].signal).toBe(controller.signal);
  });
});

  it("reports a successful commit if cancellation races after publication starts", async () => {
    const controller = new AbortController();
    const deps = dependencies({
      publishAtomically: vi.fn(async () => {
        controller.abort();
        return { ok: true, result: "committed" };
      }),
    });
    const result = await runAnswerPipeline({ prompt: "x" }, deps, { signal: controller.signal });
    expect(result).toEqual({ published: true, result: "committed" });
  });
