import { describe, expect, it } from "vitest";
import { authorizeCanonicalHoidClaims } from "./canonicalClaimSpoilerGate";
import type { ReadingManifest } from "./readingCoordinates";

const manifest: ReadingManifest = {
  bookId: "test-book",
  editionId: "edition-a",
  revision: "nav-1",
  sections: [{ sectionId: "s1", ordinal: 1 }, { sectionId: "s2", ordinal: 2 }],
};
const progress = [{ bookId: "test-book", manifestRevision: "nav-1", sectionId: "s2" }];
const claims = [{ claimId: "c1", evidence: [{ bookId: "test-book", manifestRevision: "nav-1", sectionId: "s1" }] }];

describe("canonical spoiler gate hostile containers", () => {
  it("rejects accessor-backed claim array entries without invoking the getter", () => {
    let invoked = false;
    const input: unknown[] = [];
    Object.defineProperty(input, "0", {
      enumerable: true,
      get() { invoked = true; return claims[0]; },
    });
    input.length = 1;
    expect(authorizeCanonicalHoidClaims(input, progress, { "test-book": manifest }))
      .toEqual({ status: "blocked", reason: "invalid-input" });
    expect(invoked).toBe(false);
  });

  it("rejects accessor-backed progress fields without invoking them", () => {
    let invoked = false;
    const badProgress = {
      get bookId() { invoked = true; return "test-book"; },
      manifestRevision: "nav-1",
      sectionId: "s2",
    };
    expect(authorizeCanonicalHoidClaims(claims, [badProgress], { "test-book": manifest }))
      .toEqual({ status: "blocked", reason: "invalid-input" });
    expect(invoked).toBe(false);
  });

  it("fails closed when manifest-map reflection throws", () => {
    const hostile = new Proxy({}, { ownKeys() { throw new Error("hostile"); } });
    expect(authorizeCanonicalHoidClaims(claims, progress, hostile))
      .toEqual({ status: "blocked", reason: "invalid-input" });
  });

  it("rejects extra array properties and still authorizes a plain valid batch", () => {
    const malformed = [...claims] as unknown[] & { extra?: boolean };
    malformed.extra = true;
    expect(authorizeCanonicalHoidClaims(malformed, progress, { "test-book": manifest }))
      .toEqual({ status: "blocked", reason: "invalid-input" });
    expect(authorizeCanonicalHoidClaims(claims, progress, { "test-book": manifest }))
      .toEqual({ status: "allowed", claimIds: ["c1"], blockedClaimIds: [] });
  });
});
