import { describe, expect, it, vi } from "vitest";
import { runAnswerPipeline } from "./runAnswerPipeline.mjs";

function deps(overrides = {}) {
  return {
    resolveContext: vi.fn(async () => ({
      ok: true, progressRevision: "r1", allowedWorks: ["mistborn"],
    })),
    retrieve: vi.fn(async () => ({
      ok: true, evidence: [{ id: "e1", locator: { chapter: 2 } }],
    })),
    authorizeEvidence: vi.fn(async ({ evidence }) => ({ ok: true, evidence })),
    draft: vi.fn(async () => ({ ok: true, claims: [{ id: "c1", evidenceIds: ["e1"] }] })),
    validateClaims: vi.fn(async () => ({ ok: true })),
    validateWorkScope: vi.fn(async () => ({ ok: true })),
    validateSemantics: vi.fn(async () => ({ ok: true })),
    publishAtomically: vi.fn(async () => ({ ok: true, result: "answer" })),
    ...overrides,
  };
}

describe("pipeline artifact immutability", () => {
  it("passes frozen context, evidence, claims, and bundle to later stages", async () => {
    const seen = {};
    const d = deps({
      authorizeEvidence: vi.fn(async ({ context, evidence }) => {
        seen.context = context;
        seen.evidence = evidence;
        return { ok: true, evidence };
      }),
      validateSemantics: vi.fn(async ({ context, bundle, draft }) => {
        seen.bundle = bundle;
        seen.draft = draft;
        expect(Object.isFrozen(context)).toBe(true);
        expect(Object.isFrozen(context.allowedWorks)).toBe(true);
        expect(Object.isFrozen(bundle)).toBe(true);
        expect(Object.isFrozen(bundle.claims[0])).toBe(true);
        expect(Object.isFrozen(bundle.evidence[0].locator)).toBe(true);
        return { ok: true };
      }),
    });

    const result = await runAnswerPipeline({ prompt: "explain" }, d);
    expect(result.published).toBe(true);
    expect(Object.isFrozen(seen.context)).toBe(true);
    expect(Object.isFrozen(seen.evidence)).toBe(true);
    expect(Object.isFrozen(seen.bundle)).toBe(true);
    expect(Object.isFrozen(seen.draft)).toBe(true);
  });

  it("fails closed when a stage returns non-snapshotable evidence", async () => {
    const d = deps({
      retrieve: vi.fn(async () => ({
        ok: true, evidence: [{ id: "e1", extra: undefined }],
      })),
    });
    const result = await runAnswerPipeline({}, d);
    expect(result).toMatchObject({
      published: false, stage: "retrieve", reason: "invalid_evidence_snapshot",
    });
    expect(d.authorizeEvidence).not.toHaveBeenCalled();
    expect(d.publishAtomically).not.toHaveBeenCalled();
  });

  it("does not allow a stage to mutate shared context", async () => {
    const d = deps({
      retrieve: vi.fn(async ({ context }) => {
        try { context.progressRevision = "r2"; } catch {}
        return { ok: true, evidence: [{ id: "e1" }] };
      }),
    });
    const result = await runAnswerPipeline({}, d);
    expect(result.published).toBe(true);
    expect(d.authorizeEvidence.mock.calls[0][0].context.progressRevision).toBe("r1");
    expect(d.publishAtomically.mock.calls[0][0].expectedProgressRevision).toBe("r1");
  });
});
