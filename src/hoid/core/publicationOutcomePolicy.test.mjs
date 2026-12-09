import { describe, expect, it } from "vitest";
import {
  classifyPublicationOutcome,
  resolveCancellationRace,
} from "./publicationOutcomePolicy.mjs";

describe("classifyPublicationOutcome", () => {
  it("distinguishes committed, not committed, and unknown", () => {
    expect(classifyPublicationOutcome({ outcome: "committed" }).decision).toBe("published");
    expect(classifyPublicationOutcome({ outcome: "not_committed" }).decision).toBe("not_published");
    expect(classifyPublicationOutcome({ outcome: "unknown" }).decision).toBe("reconcile");
  });

  it("never retries an unknown commit outcome", () => {
    expect(classifyPublicationOutcome({ outcome: "unknown" }).retry).toBe(false);
  });

  it("abstains on malformed outcomes", () => {
    expect(classifyPublicationOutcome({ outcome: "maybe" })).toEqual({
      decision: "abstain",
      retry: false,
      reason: "invalid_outcome",
    });
  });
});

describe("resolveCancellationRace", () => {
  it("does not claim a commit when cancellation preceded the attempt", () => {
    expect(resolveCancellationRace({
      cancelled: true,
      publicationAttempted: false,
      outcome: "committed",
    }).decision).toBe("cancelled");
  });

  it("honors a confirmed commit", () => {
    expect(resolveCancellationRace({
      cancelled: true,
      publicationAttempted: true,
      outcome: "committed",
    }).decision).toBe("published");
  });

  it("requires reconciliation for an uncertain commit", () => {
    expect(resolveCancellationRace({
      cancelled: true,
      publicationAttempted: true,
      outcome: "unknown",
    })).toEqual({
      decision: "reconcile",
      retry: false,
      reason: "commit_status_unknown",
    });
  });
});
