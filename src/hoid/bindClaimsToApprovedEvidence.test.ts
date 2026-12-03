import { describe, expect, it } from "vitest";
import { bindClaimsToApprovedEvidence } from "./bindClaimsToApprovedEvidence";

describe("bindClaimsToApprovedEvidence", () => {
  const approved = new Set(["ev-1", "ev-2"]);

  it("keeps claims only when every evidence dependency is approved", () => {
    const result = bindClaimsToApprovedEvidence([
      { claimId: "a", text: "supported", evidenceIds: ["ev-1", "ev-2"] },
      { claimId: "b", text: "unbound", evidenceIds: ["ev-3"] },
    ], approved);
    expect(result.accepted.map(claim => claim.claimId)).toEqual(["a"]);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects empty, duplicate, or malformed dependency sets", () => {
    const result = bindClaimsToApprovedEvidence([
      { claimId: "a", text: "no source", evidenceIds: [] },
      { claimId: "b", text: "duplicate source", evidenceIds: ["ev-1", "ev-1"] },
      { claimId: "c", text: "ok", evidenceIds: ["ev-1"] },
      { claimId: "c", text: "duplicate claim ID", evidenceIds: ["ev-2"] },
    ], approved);
    expect(result.accepted.map(claim => claim.claimId)).toEqual(["c"]);
    expect(result.rejectedCount).toBe(3);
  });

  it("does not execute accessors on claim records or arrays", () => {
    let calls = 0;
    const claim = Object.defineProperties({}, {
      claimId: { get() { calls++; return "a"; }, enumerable: true },
      text: { value: "x", enumerable: true },
      evidenceIds: { value: ["ev-1"], enumerable: true },
    });
    const result = bindClaimsToApprovedEvidence([claim], approved);
    expect(result.accepted).toEqual([]);
    expect(calls).toBe(0);
  });

  it("rejects sparse arrays and non-array candidates", () => {
    const sparse = new Array(1);
    expect(bindClaimsToApprovedEvidence(sparse, approved).rejectedCount).toBe(1);
    expect(bindClaimsToApprovedEvidence(null, approved).rejectedCount).toBe(1);
  });
});
