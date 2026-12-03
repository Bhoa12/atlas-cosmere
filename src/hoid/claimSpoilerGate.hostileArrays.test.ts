import { describe, expect, it } from "vitest";
import { authorizeHoidClaimsForProgress } from "./claimSpoilerGate";

const safeClaim = [{ claimId: "claim-a", evidence: [{ evidenceId: "ev-a", unlockBookId: "mistborn", unlockChapter: 3 }] }];
const progress = [{ bookId: "mistborn", chapter: 3 }];

describe("authorizeHoidClaimsForProgress hostile container inputs", () => {
  it("does not execute an accessor on a claims array element", () => {
    let invoked = false;
    const claims = [...safeClaim];
    Object.defineProperty(claims, "0", {
      enumerable: true,
      configurable: true,
      get() { invoked = true; return safeClaim[0]; },
    });
    expect(authorizeHoidClaimsForProgress(claims, progress)).toEqual({ status: "blocked", reason: "invalid-input" });
    expect(invoked).toBe(false);
  });

  it("rejects sparse arrays and arrays with extra properties", () => {
    const sparse = new Array(1);
    expect(authorizeHoidClaimsForProgress(sparse, progress)).toEqual({ status: "blocked", reason: "invalid-input" });
    const extra = [...safeClaim] as typeof safeClaim & { injected?: unknown };
    extra.injected = safeClaim[0];
    expect(authorizeHoidClaimsForProgress(extra, progress)).toEqual({ status: "blocked", reason: "invalid-input" });
  });

  it("rejects unexpected claim fields and hostile proxies", () => {
    expect(authorizeHoidClaimsForProgress(
      [{ ...safeClaim[0], providerPayload: "untrusted" }], progress,
    )).toEqual({ status: "blocked", reason: "invalid-input" });
    const hostile = new Proxy(safeClaim, { ownKeys() { throw new Error("hostile"); } });
    expect(authorizeHoidClaimsForProgress(hostile, progress)).toEqual({ status: "blocked", reason: "invalid-input" });
  });

  it("preserves normal authorization for a well-formed safe claim", () => {
    expect(authorizeHoidClaimsForProgress(safeClaim, progress)).toEqual({ status: "allowed", claimIds: ["claim-a"] });
  });
});
