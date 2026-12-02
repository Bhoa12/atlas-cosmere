import { describe, expect, it } from "vitest";
import { authorizeHoidClaimsForProgress } from "./claimSpoilerGate";

describe("spoiler gate hostile inputs", () => {
  const progress = [{ bookId: "book.one", chapter: 4 }];
  const claims = [{ claimId: "claim.safe", evidence: [
    { evidenceId: "ev.one", unlockBookId: "book.one", unlockChapter: 3 },
  ] }];

  it("rejects empty claim batches rather than returning an empty authorization", () => {
    expect(authorizeHoidClaimsForProgress([], progress)).toEqual({
      status: "blocked", reason: "invalid-input",
    });
  });

  it("rejects accessors without invoking them", () => {
    let invoked = false;
    const malicious = Object.defineProperty({ evidence: claims[0].evidence }, "claimId", {
      enumerable: true, get() { invoked = true; return "claim.safe"; },
    });
    expect(authorizeHoidClaimsForProgress([malicious], progress)).toEqual({
      status: "blocked", reason: "invalid-input",
    });
    expect(invoked).toBe(false);
  });

  it("fails closed when a proxy throws during reflection", () => {
    const hostile = new Proxy({}, { ownKeys() { throw new Error("hostile"); } });
    expect(authorizeHoidClaimsForProgress([hostile], progress)).toEqual({
      status: "blocked", reason: "invalid-input",
    });
  });
});
