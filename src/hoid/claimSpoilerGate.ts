/**
 * Deterministic, provider-independent claim spoiler gate.
 *
 * This module decides only whether evidence unlock positions are covered by
 * the reader's current progress. It does not inspect or emit narrative text,
 * resolve EPUB locators, or establish that evidence is editorially true.
 * Callers must obtain both evidence and progress from trusted host services.
 */

export type HoidSpoilerProgress = Readonly<{
  bookId: string;
  chapter?: number;
  completed?: boolean;
}>;

export type HoidSpoilerEvidence = Readonly<{
  evidenceId: string;
  unlockBookId: string;
  unlockChapter: number;
}>;

export type HoidSpoilerClaim = Readonly<{
  claimId: string;
  evidence: readonly HoidSpoilerEvidence[];
}>;

export type HoidSpoilerDecision =
  | Readonly<{ status: "allowed"; claimIds: readonly string[] }>
  | Readonly<{
      status: "blocked";
      reason: "invalid-input" | "progress-unknown" | "spoiler-boundary";
    }>;

const ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function reached(
  unlockBookId: string,
  unlockChapter: number,
  progress: ReadonlyMap<string, HoidSpoilerProgress>,
): boolean {
  const position = progress.get(unlockBookId);
  if (!position) return false;
  if (position.completed === true) return true;
  return typeof position.chapter === "number" &&
    Number.isSafeInteger(position.chapter) &&
    position.chapter >= unlockChapter;
}

/**
 * Authorize claims independently. A claim is allowed only when every evidence
 * unlock point is reached. Unknown or malformed progress blocks the whole
 * decision; an unsafe claim is omitted while independently safe claims remain.
 */
export function authorizeHoidClaimsForProgress(
  claimsInput: unknown,
  progressInput: unknown,
): HoidSpoilerDecision {
  if (!Array.isArray(claimsInput) || !Array.isArray(progressInput)) {
    return Object.freeze({ status: "blocked", reason: "invalid-input" });
  }

  const progress = new Map<string, HoidSpoilerProgress>();
  for (const raw of progressInput) {
    if (!isRecord(raw) ||
        typeof raw.bookId !== "string" || !ID.test(raw.bookId) ||
        (raw.chapter !== undefined &&
          (typeof raw.chapter !== "number" || !Number.isSafeInteger(raw.chapter) || raw.chapter < 0)) ||
        (raw.completed !== undefined && typeof raw.completed !== "boolean") ||
        progress.has(raw.bookId)) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    progress.set(raw.bookId, Object.freeze({
      bookId: raw.bookId,
      ...(raw.chapter === undefined ? {} : { chapter: raw.chapter }),
      ...(raw.completed === undefined ? {} : { completed: raw.completed }),
    }));
  }

  const claimIds = new Set<string>();
  const allowed: string[] = [];
  let blockedByBoundary = false;

  for (const raw of claimsInput) {
    if (!isRecord(raw) ||
        typeof raw.claimId !== "string" || !ID.test(raw.claimId) ||
        claimIds.has(raw.claimId) ||
        !Array.isArray(raw.evidence) || raw.evidence.length === 0) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    claimIds.add(raw.claimId);

    const evidenceIds = new Set<string>();
    let safe = true;
    for (const item of raw.evidence) {
      if (!isRecord(item) ||
          typeof item.evidenceId !== "string" || !ID.test(item.evidenceId) ||
          evidenceIds.has(item.evidenceId) ||
          typeof item.unlockBookId !== "string" || !ID.test(item.unlockBookId) ||
          typeof item.unlockChapter !== "number" ||
          !Number.isSafeInteger(item.unlockChapter) || item.unlockChapter < 0) {
        return Object.freeze({ status: "blocked", reason: "invalid-input" });
      }
      evidenceIds.add(item.evidenceId);
      if (!progress.has(item.unlockBookId)) {
        return Object.freeze({ status: "blocked", reason: "progress-unknown" });
      }
      if (!reached(item.unlockBookId, item.unlockChapter, progress)) safe = false;
    }
    if (safe) allowed.push(raw.claimId);
    else blockedByBoundary = true;
  }

  if (allowed.length === 0 && blockedByBoundary) {
    return Object.freeze({ status: "blocked", reason: "spoiler-boundary" });
  }
  return Object.freeze({ status: "allowed", claimIds: Object.freeze(allowed) });
}
