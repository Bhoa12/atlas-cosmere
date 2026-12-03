import { describe, expect, it, vi } from "vitest";
import { retrieveThroughBoundary } from "./retrieveThroughBoundary";

const request = {
  source: {
    workId: "work-test",
    editionId: "edition-test",
    manifestRevision: "manifest-test",
    sectionId: "section-1",
  },
  query: "synthetic query",
};

describe("retrieveThroughBoundary", () => {
  it("passes through a structurally valid retrieved result", async () => {
    const adapter = {
      retrieve: vi.fn().mockResolvedValue({
        status: "retrieved",
        evidence: {
          evidenceId: "evidence-test",
          source: request.source,
          passage: "synthetic passage",
        },
      }),
    };
    const result = await retrieveThroughBoundary(adapter, request);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.result.status).toBe("retrieved");
  });

  it("converts adapter exceptions to a generic source error without leaking details", async () => {
    const adapter = {
      retrieve: vi.fn().mockRejectedValue(new Error("private passage in error")),
    };
    const result = await retrieveThroughBoundary(adapter, request);
    expect(result).toEqual({
      ok: true,
      result: { status: "unavailable", reason: "source-error" },
    });
    expect(JSON.stringify(result)).not.toContain("private passage");
  });

  it("rejects malformed adapter payloads", async () => {
    const adapter = {
      retrieve: vi.fn().mockResolvedValue({
        status: "retrieved",
        evidence: { evidenceId: "e", source: request.source, passage: " " },
      }),
    };
    expect(await retrieveThroughBoundary(adapter, request)).toEqual({
      ok: false,
      code: "malformed-adapter-result",
    });
  });

  it("does not turn not-checked into a retrieved result", async () => {
    const adapter = { retrieve: vi.fn().mockResolvedValue({ status: "not-checked" }) };
    const result = await retrieveThroughBoundary(adapter, request);
    expect(result).toEqual({ ok: true, result: { status: "not-checked" } });
  });
});
