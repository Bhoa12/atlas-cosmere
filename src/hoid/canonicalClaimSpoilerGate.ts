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
type DataRecord = Record<string, unknown>;

/** Copy only own enumerable data properties; never invoke getters. */
function snapshotRecord(value: unknown, allowed: readonly string[]): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return null;
    const out: DataRecord = Object.create(null) as DataRecord;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return null;
      out[key] = descriptor.value;
    }
    return out;
  } catch {
    return null;
  }
}

/** Copy a dense array with no accessors, symbols, or extra properties. */
function snapshotArray(value: unknown, minimumLength: number): unknown[] | null {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    const length = value.length;
    if (!Number.isSafeInteger(length) || length < minimumLength || keys.length !== length + 1) return null;
    const out: unknown[] = [];
    for (let index = 0; index < length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return null;
      out.push(descriptor.value);
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !("value" in lengthDescriptor) || lengthDescriptor.value !== length) return null;
    return out;
  } catch {
    return null;
  }
}

function snapshotManifestMap(value: unknown): Map<string, ReadingManifest> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string")) return null;
    const result = new Map<string, ReadingManifest>();
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return null;
      if (typeof descriptor.value !== "object" || descriptor.value === null) return null;
      result.set(key, descriptor.value as ReadingManifest);
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Coordinate-based spoiler gate. Inputs must originate in trusted host services.
 * This boundary checks unlock positions only, not editorial truth or source access.
 * All caller-controlled records, arrays, and the manifest map are snapshotted
 * before iteration so accessors and hostile reflection fail closed.
 */
export function authorizeCanonicalHoidClaims(
  claimsInput: unknown,
  progressInput: unknown,
  manifestsInput: unknown,
): CanonicalSpoilerDecision {
  try {
    const claims = snapshotArray(claimsInput, 1);
    const progressItems = snapshotArray(progressInput, 0);
    const manifests = snapshotManifestMap(manifestsInput);
    if (!claims || !progressItems || !manifests) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }

    const progressByBook = new Map<string, CanonicalReadingProgress>();
    for (const item of progressItems) {
      const p = snapshotRecord(item, ["bookId", "manifestRevision", "sectionId"]);
      if (!p || typeof p.bookId !== "string" || !p.bookId ||
          typeof p.manifestRevision !== "string" || !p.manifestRevision ||
          typeof p.sectionId !== "string" || !p.sectionId ||
          progressByBook.has(p.bookId)) {
        return Object.freeze({ status: "blocked", reason: "invalid-input" });
      }
      progressByBook.set(p.bookId, Object.freeze({
        bookId: p.bookId, manifestRevision: p.manifestRevision, sectionId: p.sectionId,
      }));
    }

    const seenClaims = new Set<string>();
    const allowed: string[] = [];
    const blocked: string[] = [];
    for (const item of claims) {
      const claim = snapshotRecord(item, ["claimId", "evidence"]);
      const evidenceItems = claim ? snapshotArray(claim.evidence, 1) : null;
      if (!claim || typeof claim.claimId !== "string" || !claim.claimId ||
          seenClaims.has(claim.claimId) || !evidenceItems) {
        return Object.freeze({ status: "blocked", reason: "invalid-input" });
      }
      seenClaims.add(claim.claimId);
      let claimSafe = true;
      for (const itemEvidence of evidenceItems) {
        const evidence = snapshotRecord(itemEvidence, ["bookId", "manifestRevision", "sectionId"]);
        if (!evidence || typeof evidence.bookId !== "string" || !evidence.bookId ||
            typeof evidence.manifestRevision !== "string" || !evidence.manifestRevision ||
            typeof evidence.sectionId !== "string" || !evidence.sectionId) {
          return Object.freeze({ status: "blocked", reason: "invalid-input" });
        }
        const current = progressByBook.get(evidence.bookId);
        if (!current) return Object.freeze({ status: "blocked", reason: "progress-unknown" });
        const manifest = manifests.get(evidence.bookId);
        if (!manifest || manifest.revision !== evidence.manifestRevision ||
            current.manifestRevision !== evidence.manifestRevision ||
            manifest.bookId !== evidence.bookId) {
          return Object.freeze({ status: "blocked", reason: "manifest-mismatch" });
        }
        const result = compareEvidenceSectionsToProgress(manifest, [evidence.sectionId], current.sectionId);
        if (result.status !== "compared" || result.comparisons[0] !== "same-or-before") claimSafe = false;
      }
      (claimSafe ? allowed : blocked).push(claim.claimId);
    }
    return Object.freeze({
      status: "allowed",
      claimIds: Object.freeze(allowed),
      blockedClaimIds: Object.freeze(blocked),
    });
  } catch {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }
}
