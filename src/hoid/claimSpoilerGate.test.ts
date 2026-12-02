import { describe, expect, it } from "vitest";
import { authorizeHoidClaimsForProgress } from "./claimSpoilerGate";

const evidence = (evidenceId: string, unlockBookId: string, unlockChapter: number) => ({
  evidenceId,
  unlockBookId,
  unlockChapter,
});

describe("claim-level spoiler gate", () => {
  it("allows a claim at the inclusive unlock chapter", () => {
    expect(authorizeHoidClaimsForProgress(
      [{ claimId: "claim.safe", evidence: [evidence("ev.one", "book.one", 7)] }],
      [{ bookId: "book.one", chapter: 7 }],
    )).toEqual({ status: "allowed", claimIds: ["claim.safe"] });
  });

  it("blocks a claim whose evidence unlocks after current progress", () => {
    expect(authorizeHoidClaimsForProgress(
      [{ claimId: "claim.later", evidence: [evidence("ev.one", "book.one", 8)] }],
      [{ bookId: "book.one", chapter: 7 }],
    )).toEqual({ status: "blocked", reason: "spoiler-boundary" });
  });

  it("filters an unsafe claim without discarding an independent safe claim", () => {
    expect(authorizeHoidClaimsForProgress([
      { claimId: "claim.safe", evidence: [evidence("ev.safe", "book.one", 3)] },
      { claimId: "claim.later", evidence: [evidence("ev.later", "book.one", 9)] },
    ], [{ bookId: "book.one", chapter: 5 }])).toEqual({
      status: "allowed",
      claimIds: ["claim.safe"],
    });
  });

  it("requires every evidence unlock point for a claim to be reached", () => {
    expect(authorizeHoidClaimsForProgress([
      { claimId: "claim.crossbook", evidence: [
        evidence("ev.one", "book.one", 2),
        evidence("ev.two", "book.two", 4),
      ] },
    ], [
      { bookId: "book.one", chapter: 10 },
      { bookId: "book.two", chapter: 3 },
    ])).toEqual({ status: "blocked", reason: "spoiler-boundary" });
  });

  it("accepts a completed work even when its chapter is unavailable", () => {
    expect(authorizeHoidClaimsForProgress([
      { claimId: "claim.complete", evidence: [evidence("ev.one", "book.one", 99)] },
    ], [{ bookId: "book.one", completed: true }])).toEqual({
      status: "allowed",
      claimIds: ["claim.complete"],
    });
  });

  it("fails closed when progress for an evidence work is unknown", () => {
    expect(authorizeHoidClaimsForProgress([
      { claimId: "claim.unknown", evidence: [evidence("ev.one", "book.one", 1)] },
    ], [])).toEqual({ status: "blocked", reason: "progress-unknown" });
  });

  it("rejects duplicate claim or evidence identifiers", () => {
    const claim = { claimId: "claim.one", evidence: [evidence("ev.one", "book.one", 1)] };
    expect(authorizeHoidClaimsForProgress([claim, claim], [
      { bookId: "book.one", chapter: 1 },
    ])).toEqual({ status: "blocked", reason: "invalid-input" });
    expect(authorizeHoidClaimsForProgress([{
      claimId: "claim.one",
      evidence: [evidence("ev.one", "book.one", 1), evidence("ev.one", "book.one", 1)],
    }], [{ bookId: "book.one", chapter: 1 }])).toEqual({
      status: "blocked",
      reason: "invalid-input",
    });
  });

  it("rejects malformed or duplicate progress entries", () => {
    expect(authorizeHoidClaimsForProgress([], [
      { bookId: "book.one", chapter: -1 },
    ])).toEqual({ status: "blocked", reason: "invalid-input" });
    expect(authorizeHoidClaimsForProgress([], [
      { bookId: "book.one", chapter: 1 },
      { bookId: "book.one", chapter: 2 },
    ])).toEqual({ status: "blocked", reason: "invalid-input" });
  });
});
