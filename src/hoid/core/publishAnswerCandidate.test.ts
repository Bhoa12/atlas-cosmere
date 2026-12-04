import { describe, expect, it, vi } from "vitest";
import { publishAnswerCandidate } from "./publishAnswerCandidate.ts";
import type { AnswerCandidate } from "./evaluateAnswerCandidate.ts";

const validCandidate: AnswerCandidate = {
  text: "A supported answer.",
  claims: [{ id: "c1", evidenceIds: ["e1"], verified: true }],
  evidence: [{
    id: "e1", workId: "work-a", sectionOrdinal: 3, provenanceVerified: true,
  }],
  progress: [{
    workId: "work-a", editionId: "edition-a", manifestRevision: "m1",
    completedThrough: 3,
  }],
  expectedProgressRevision: "progress-r7",
  currentProgressRevision: "progress-r7",
};

describe("publishAnswerCandidate", () => {
  it("rejects a missing idempotency key before calling publisher", async () => {
    const publisher = vi.fn(async () => ({ status: "committed" as const }));
    const result = await publishAnswerCandidate(validCandidate, "  ", publisher);
    expect(result).toEqual({ published: false, reason: "invalid-publication-key" });
    expect(publisher).not.toHaveBeenCalled();
  });

  it("does not call publisher when the gate denies", async () => {
    const publisher = vi.fn(async () => ({ status: "committed" as const }));
    const result = await publishAnswerCandidate(
      { ...validCandidate, currentProgressRevision: "stale" }, "request-1", publisher,
    );
    expect(result).toMatchObject({ published: false, reason: "gate-denied" });
    expect(publisher).not.toHaveBeenCalled();
  });

  it("passes key, revision and verified evidence to atomic publisher", async () => {
    const publisher = vi.fn(async () => ({ status: "committed" as const }));
    const result = await publishAnswerCandidate(validCandidate, "request-1", publisher);
    expect(result).toEqual({ published: true, replayed: false, evidenceIds: ["e1"] });
    expect(publisher).toHaveBeenCalledWith({
      publicationKey: "request-1",
      text: "A supported answer.",
      expectedProgressRevision: "progress-r7",
      evidenceIds: ["e1"],
    });
  });

  it("recognizes an idempotent replay as already published", async () => {
    const result = await publishAnswerCandidate(validCandidate, "request-1", async () => ({
      status: "already-committed",
    }));
    expect(result).toEqual({ published: true, replayed: true, evidenceIds: ["e1"] });
  });

  it("treats a failed compare-and-publish as a progress conflict", async () => {
    const result = await publishAnswerCandidate(validCandidate, "request-1", async () => ({
      status: "progress-conflict",
    }));
    expect(result).toEqual({ published: false, reason: "progress-conflict" });
  });

  it("fails closed when the publisher throws", async () => {
    const result = await publishAnswerCandidate(validCandidate, "request-1", async () => {
      throw new Error("storage unavailable");
    });
    expect(result).toEqual({ published: false, reason: "publisher-error" });
  });
});
