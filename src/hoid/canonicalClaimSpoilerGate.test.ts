import { describe, expect, it } from "vitest";
import { authorizeCanonicalHoidClaims } from "./canonicalClaimSpoilerGate";
import type { ReadingManifest } from "./readingCoordinates";

const manifest: ReadingManifest = {
  bookId: "mistborn-final-empire",
  editionId: "test-edition",
  revision: "nav-v1",
  sections: [
    { sectionId: "ch-1", ordinal: 1 },
    { sectionId: "ch-2", ordinal: 2 },
    { sectionId: "ch-3", ordinal: 3 },
  ],
};

const manifests = { "mistborn-final-empire": manifest };
const progress = [{ bookId: manifest.bookId, manifestRevision: "nav-v1", sectionId: "ch-2" }];

describe("authorizeCanonicalHoidClaims", () => {
  it("allows evidence at or before progress and blocks later evidence independently", () => {
    const result = authorizeCanonicalHoidClaims([
      { claimId: "safe", evidence: [{ bookId: manifest.bookId, manifestRevision: "nav-v1", sectionId: "ch-1" }] },
      { claimId: "future", evidence: [{ bookId: manifest.bookId, manifestRevision: "nav-v1", sectionId: "ch-3" }] },
    ], progress, manifests);
    expect(result).toEqual({ status: "allowed", claimIds: ["safe"], blockedClaimIds: ["future"] });
  });

  it("requires progress for every referenced work", () => {
    const result = authorizeCanonicalHoidClaims([
      { claimId: "cross-work", evidence: [{ bookId: "unknown-work", manifestRevision: "nav-v1", sectionId: "ch-1" }] },
    ], progress, manifests);
    expect(result).toEqual({ status: "blocked", reason: "progress-unknown" });
  });

  it("rejects stale manifest revisions instead of comparing ordinals", () => {
    const result = authorizeCanonicalHoidClaims([
      { claimId: "stale", evidence: [{ bookId: manifest.bookId, manifestRevision: "nav-v0", sectionId: "ch-1" }] },
    ], progress, manifests);
    expect(result).toEqual({ status: "blocked", reason: "manifest-mismatch" });
  });

  it("blocks unknown section IDs and empty evidence", () => {
    const unknown = authorizeCanonicalHoidClaims([
      { claimId: "unknown", evidence: [{ bookId: manifest.bookId, manifestRevision: "nav-v1", sectionId: "missing" }] },
    ], progress, manifests);
    expect(unknown).toEqual({ status: "allowed", claimIds: [], blockedClaimIds: ["unknown"] });
    const empty = authorizeCanonicalHoidClaims([
      { claimId: "empty", evidence: [] },
    ], progress, manifests);
    expect(empty).toEqual({ status: "blocked", reason: "invalid-input" });
  });
});
