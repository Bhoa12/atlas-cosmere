import { compareEvidenceSectionsToProgress, type ReadingManifest } from "./readingCoordinates";

export type CanonicalSpoilerEvidence = Readonly<{
  bookId: string;
  manifestRevision: string;
  sectionId: string;
}>;
export type CanonicalSpoilerClaim = Readonly<{
  claimId: string;
  evidence: readonly CanonicalSpoilerEvidence[];
}>;
export type CanonicalReadingProgress = Readonly<{
  bookId: string;
  manifestRevision: string;
  sectionId: string;
}>;
export type CanonicalSpoilerDecision =
  | Readonly<{ status: "allowed"; claimIds: readonly string[]; blockedClaimIds: readonly string[] }>
  | Readonly<{ status: "blocked"; reason: "invalid-input" | "progress-unknown" | "manifest-mismatch" }>;

type ManifestMap = Readonly<Record<string, ReadingManifest>>;

/**
 * Coordinate-based spoiler gate. Inputs must be canonicalized by trusted host
 * services; this function is not a substitute for source/evidence verification.
 * Each evidence item is checked against progress for its own book and the exact
 * edition-scoped manifest revision. Unknown or incomparable coordinates fail closed.
 */
export function authorizeCanonicalHoidClaims(
  claims: readonly CanonicalSpoilerClaim[],
  progress: readonly CanonicalReadingProgress[],
  manifests: ManifestMap,
): CanonicalSpoilerDecision {
  if (!Array.isArray(claims) || claims.length === 0 || !Array.isArray(progress) || !manifests ||
      typeof manifests !== "object") {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }

  const progressByBook = new Map<string, CanonicalReadingProgress>();
  for (const p of progress) {
    if (!p || typeof p.bookId !== "string" || typeof p.manifestRevision !== "string" ||
        typeof p.sectionId !== "string" || progressByBook.has(p.bookId)) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    progressByBook.set(p.bookId, p);
  }

  const seenClaims = new Set<string>();
  const allowed: string[] = [];
  const blocked: string[] = [];
  for (const claim of claims) {
    if (!claim || typeof claim.claimId !== "string" || seenClaims.has(claim.claimId) ||
        !Array.isArray(claim.evidence) || claim.evidence.length === 0) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    seenClaims.add(claim.claimId);
    let claimSafe = true;
    for (const evidence of claim.evidence) {
      if (!evidence || typeof evidence.bookId !== "string" ||
          typeof evidence.manifestRevision !== "string" || typeof evidence.sectionId !== "string") {
        return Object.freeze({ status: "blocked", reason: "invalid-input" });
      }
      const current = progressByBook.get(evidence.bookId);
      if (!current) return Object.freeze({ status: "blocked", reason: "progress-unknown" });
      const manifest = manifests[evidence.bookId];
      if (!manifest || manifest.revision !== evidence.manifestRevision ||
          current.manifestRevision !== evidence.manifestRevision ||
          manifest.bookId !== evidence.bookId) {
        return Object.freeze({ status: "blocked", reason: "manifest-mismatch" });
      }
      const result = compareEvidenceSectionsToProgress(
        manifest, [evidence.sectionId], current.sectionId,
      );
      if (result.status !== "compared" || result.comparisons[0] !== "same-or-before") claimSafe = false;
    }
    (claimSafe ? allowed : blocked).push(claim.claimId);
  }
  return Object.freeze({
    status: "allowed",
    claimIds: Object.freeze(allowed),
    blockedClaimIds: Object.freeze(blocked),
  });
}
