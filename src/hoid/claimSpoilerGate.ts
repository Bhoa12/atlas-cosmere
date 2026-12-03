/**
 * Deterministic, provider-independent claim spoiler gate.
 * Trust boundary: inputs must originate in host services; this gate checks
 * only unlock positions, not editorial truth, edition identity, or EPUB access.
 *
 * Arrays and records are snapshotted from own data descriptors. Accessors,
 * unexpected keys, sparse arrays, and hostile reflection fail closed.
 */
export type HoidSpoilerProgress = Readonly<{ bookId: string; chapter?: number; completed?: boolean }>;
export type HoidSpoilerEvidence = Readonly<{ evidenceId: string; unlockBookId: string; unlockChapter: number }>;
export type HoidSpoilerClaim = Readonly<{ claimId: string; evidence: readonly HoidSpoilerEvidence[] }>;
export type HoidSpoilerDecision =
  | Readonly<{ status: "allowed"; claimIds: readonly string[] }>
  | Readonly<{ status: "blocked"; reason: "invalid-input" | "progress-unknown" | "spoiler-boundary" }>;

const ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;

function snapshotRecord(value: unknown, allowed: readonly string[]): Record<string, unknown> | undefined {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return undefined;
    const result: Record<string, unknown> = Object.create(null);
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return undefined;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return undefined;
  }
}

/** Copy a dense array containing only own data elements and no extra properties. */
function snapshotArray(value: unknown, minimumLength: number): unknown[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return undefined;
    const keys = Reflect.ownKeys(value);
    const length = value.length;
    if (!Number.isSafeInteger(length) || length < minimumLength || keys.length !== length + 1) return undefined;
    const result: unknown[] = [];
    for (let index = 0; index < length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return undefined;
      result.push(descriptor.value);
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !("value" in lengthDescriptor) || lengthDescriptor.value !== length) return undefined;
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
  const claimItems = snapshotArray(claimsInput, 1);
  const progressItems = snapshotArray(progressInput, 0);
  if (!claimItems || !progressItems) return Object.freeze({ status: "blocked", reason: "invalid-input" });

  const progress = new Map<string, HoidSpoilerProgress>();
  for (const item of progressItems) {
    const raw = snapshotRecord(item, ["bookId", "chapter", "completed"]);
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
  for (const item of claimItems) {
    const raw = snapshotRecord(item, ["claimId", "evidence"]);
    const evidenceItems = raw ? snapshotArray(raw.evidence, 1) : undefined;
    if (!raw || typeof raw.claimId !== "string" || !ID.test(raw.claimId) ||
      seenClaims.has(raw.claimId) || !evidenceItems) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    seenClaims.add(raw.claimId);
    const seenEvidence = new Set<string>();
    let safe = true;
    for (const evidenceItem of evidenceItems) {
      const evidence = snapshotRecord(evidenceItem, ["evidenceId", "unlockBookId", "unlockChapter"]);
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

/** Any hostile reflection behavior fails closed without invoking input getters. */
export function authorizeHoidClaimsForProgress(claimsInput: unknown, progressInput: unknown): HoidSpoilerDecision {
  try {
    return authorize(claimsInput, progressInput);
  } catch {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }
}
