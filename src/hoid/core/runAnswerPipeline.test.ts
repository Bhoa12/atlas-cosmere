import { describe, expect, it, vi } from "vitest";
import { runAnswerPipeline } from "./runAnswerPipeline.mjs";

function validDependencies(overrides = {}) {
  return {
    resolveContext: vi.fn(async () => ({ ok: true, progressRevision: "r1" })),
    retrieve: vi.fn(async () => ({ ok: true, evidence: [{ id: "e1" }] })),
    authorizeEvidence: vi.fn(async () => ({ ok: true, evidence: [{ id: "e1" }] })),
    draft: vi.fn(async () => ({ ok: true, claims: [{ id: "c1" }] })),
    validateClaims: vi.fn(async () => ({ ok: true })),
    validateWorkScope: vi.fn(async () => ({ ok: true })),
    validateSemantics: vi.fn(async () => ({ ok: true })),
    publishAtomically: vi.fn(async () => ({ ok: true, result: "answer" })),
    ...overrides,
  };
}

describe("runAnswerPipeline", () => {
  it("runs stages in order and publishes only after all validators", async () => {
    const deps = validDependencies();
    const result = await runAnswerPipeline({ prompt: "question" }, deps);
    expect(result).toEqual({ published: true, result: "answer" });
    expect(deps.publishAtomically).toHaveBeenCalledWith(expect.objectContaining({
      expectedProgressRevision: "r1",
    }));
    expect(deps.validateSemantics.mock.invocationCallOrder[0])
      .toBeLessThan(deps.publishAtomically.mock.invocationCallOrder[0]);
  });

  it("does not publish when authorization yields no evidence", async () => {
    const deps = validDependencies({
      authorizeEvidence: vi.fn(async () => ({ ok: true, evidence: [] })),
    });
    const result = await runAnswerPipeline({}, deps);
    expect(result).toMatchObject({ published: false, stage: "authorizeEvidence" });
    expect(deps.draft).not.toHaveBeenCalled();
    expect(deps.publishAtomically).not.toHaveBeenCalled();
  });

  it("does not publish when any claim validator rejects", async () => {
    const deps = validDependencies({
      validateWorkScope: vi.fn(async () => ({ ok: false, code: "cross_work_evidence" })),
    });
    const result = await runAnswerPipeline({}, deps);
    expect(result).toMatchObject({ published: false, stage: "validateWorkScope" });
    expect(deps.publishAtomically).not.toHaveBeenCalled();
  });

  it("fails closed on a thrown stage", async () => {
    const deps = validDependencies({
      validateSemantics: vi.fn(async () => { throw new Error("unavailable"); }),
    });
    const result = await runAnswerPipeline({}, deps);
    expect(result).toEqual({ published: false, stage: "pipeline", reason: "stage_exception" });
    expect(deps.publishAtomically).not.toHaveBeenCalled();
  });
});
