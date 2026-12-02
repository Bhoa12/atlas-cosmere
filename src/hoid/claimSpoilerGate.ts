/**
 * Deterministic, provider-independent claim spoiler gate.
 * Trust boundary: inputs must originate in host services; this gate checks
 * only unlock positions, not editorial truth, edition identity, or EPUB access.
 */

export type HoidSpoilerProgress = Readonly<{ bookId: string; chapter?: number; completed?: boolean }>;
export type HoidSpoilerEvidence = Readonly<{ evidenceId: string; unlockBookId: string; unlockChapter: number }>;
export type HoidSpoilerClaim = Readonly<{ claimId: string; evidence: readonly HoidSpoilerEvidence[] }>;
export type HoidSpoilerDecision =
  | Readonly<{ status: "allowed"; claimIds: readonly string[] }>
  | Readonly<{ status: "blocked"; reason: "invalid-input" | "progress-unknown" | "spoiler-boundary" }>;

const ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;

/** Snapshot own data properties only; never invoke getters or proxy get traps. */
function dataRecord(value: unknown): Record<string, unknown> | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const result: Record<string, unknown> = Object.create(null);
    for (const key of Reflect.ownKeys(descriptors)) {
      if (typeof key !== "string") return undefined;
      const descriptor = descriptors[key];
      if (!descriptor || !("value" in descriptor) || descriptor.get || descriptor.set) return undefined;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return undefined;
  }
}

function reached(bookId: string, chapter: number, progress: Map<string, HoidSpoilerProgress>): boolean {
  const position = progress.get(bookId);
  return !!position && (position.completed === true ||
    (typeof position.chapter === "number" && Number.isSafeInteger(position.chapter) && position.chapter >= chapter));
}

function authorize(claimsInput: unknown, progressInput: unknown): HoidSpoilerDecision {
  if (!Array.isArray(claimsInput) || claimsInput.length === 0 || !Array.isArray(progressInput)) {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }
  const progress = new Map<string, HoidSpoilerProgress>();
  for (const item of progressInput) {
    const raw = dataRecord(item);
    if (!raw || typeof raw.bookId !== "string" || !ID.test(raw.bookId) ||
      (raw.chapter !== undefined && (typeof raw.chapter !== "number" || !Number.isSafeInteger(raw.chapter) || raw.chapter < 0)) ||
      (raw.completed !== undefined && typeof raw.completed !== "boolean") || progress.has(raw.bookId)) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    progress.set(raw.bookId, Object.freeze({
      bookId: raw.bookId,
      ...(raw.chapter === undefined ? {} : { chapter: raw.chapter }),
      ...(raw.completed === undefined ? {} : { completed: raw.completed }),
    }));
  }

  const seenClaims = new Set<string>();
  const allowed: string[] = [];
  let boundaryBlocked = false;
  for (const item of claimsInput) {
    const raw = dataRecord(item);
    if (!raw || typeof raw.claimId !== "string" || !ID.test(raw.claimId) ||
      seenClaims.has(raw.claimId) || !Array.isArray(raw.evidence) || raw.evidence.length === 0) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    seenClaims.add(raw.claimId);
    const seenEvidence = new Set<string>();
    let safe = true;
    for (const evidenceItem of raw.evidence) {
      const evidence = dataRecord(evidenceItem);
      if (!evidence || typeof evidence.evidenceId !== "string" || !ID.test(evidence.evidenceId) ||
        seenEvidence.has(evidence.evidenceId) || typeof evidence.unlockBookId !== "string" ||
        !ID.test(evidence.unlockBookId) || typeof evidence.unlockChapter !== "number" ||
        !Number.isSafeInteger(evidence.unlockChapter) || evidence.unlockChapter < 0) {
        return Object.freeze({ status: "blocked", reason: "invalid-input" });
      }
      seenEvidence.add(evidence.evidenceId);
      if (!progress.has(evidence.unlockBookId)) {
        return Object.freeze({ status: "blocked", reason: "progress-unknown" });
      }
      if (!reached(evidence.unlockBookId, evidence.unlockChapter, progress)) safe = false;
    }
    if (safe) allowed.push(raw.claimId);
    else boundaryBlocked = true;
  }
  if (allowed.length === 0 && boundaryBlocked) return Object.freeze({ status: "blocked", reason: "spoiler-boundary" });
  return Object.freeze({ status: "allowed", claimIds: Object.freeze(allowed) });
}

/** Any hostile reflection/array behavior fails closed. */
export function authorizeHoidClaimsForProgress(claimsInput: unknown, progressInput: unknown): HoidSpoilerDecision {
  try {
    return authorize(claimsInput, progressInput);
  } catch {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }
}
