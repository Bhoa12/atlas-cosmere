/**
 * Host-owned, one-shot action handles for HoidScreen.
 *
 * The UI receives only an opaque handle. It never supplies a chapter, locator,
 * subject, or progress value as authorization. The host must provide a
 * cryptographically secure handle factory and read the live snapshot from its
 * authoritative reader/editorial stores at action time.
 */

export type HoidRecommendationAuthorizationSnapshot = Readonly<{
  subjectFingerprint: string;
  progressRevision: number;
  scopeFingerprint: string;
  editorialRevision: string;
  navigationManifestRevision: string;
}>;

export type HoidAuthorizedReaderAction = Readonly<{
  kind: "open-verified-location";
  editionId: string;
  locatorId: string;
  unitOrdinal: number;
}>;

export type HoidRecommendationActionHandle = string & {
  readonly __hoidRecommendationActionHandle: unique symbol;
}>;

type Entry = Readonly<{
  snapshot: HoidRecommendationAuthorizationSnapshot;
  action: HoidAuthorizedReaderAction;
}>;

export type HoidActionResolution =
  | Readonly<{ status: "authorized"; action: HoidAuthorizedReaderAction }>
  | Readonly<{ status: "rejected"; reason: "unknown-handle" | "stale-context" | "invalid-live-snapshot" }>;

function isSnapshot(value: unknown): value is HoidRecommendationAuthorizationSnapshot {
  if (value === null || typeof value !== "object") return false;
  const s = value as Partial<HoidRecommendationAuthorizationSnapshot>;
  return typeof s.subjectFingerprint === "string" && s.subjectFingerprint.length > 0 &&
    Number.isSafeInteger(s.progressRevision) && (s.progressRevision as number) >= 0 &&
    typeof s.scopeFingerprint === "string" && s.scopeFingerprint.length > 0 &&
    typeof s.editorialRevision === "string" && s.editorialRevision.length > 0 &&
    typeof s.navigationManifestRevision === "string" && s.navigationManifestRevision.length > 0;
}

function sameSnapshot(a: HoidRecommendationAuthorizationSnapshot, b: HoidRecommendationAuthorizationSnapshot): boolean {
  return a.subjectFingerprint === b.subjectFingerprint &&
    a.progressRevision === b.progressRevision &&
    a.scopeFingerprint === b.scopeFingerprint &&
    a.editorialRevision === b.editorialRevision &&
    a.navigationManifestRevision === b.navigationManifestRevision;
}

function isAction(value: unknown): value is HoidAuthorizedReaderAction {
  if (value === null || typeof value !== "object") return false;
  const a = value as Partial<HoidAuthorizedReaderAction>;
  return a.kind === "open-verified-location" &&
    typeof a.editionId === "string" && a.editionId.length > 0 &&
    typeof a.locatorId === "string" && a.locatorId.length > 0 &&
    Number.isSafeInteger(a.unitOrdinal) && (a.unitOrdinal as number) >= 0;
}

/**
 * Create a session-local registry. handleFactory MUST return unpredictable,
 * unique values from a cryptographically secure source (for example,
 * crypto.randomUUID in the host). This module intentionally has no global
 * randomness or browser dependency.
 */
export function createHoidRecommendationActionRegistry(
  handleFactory: () => string,
) {
  const entries = new Map<string, Entry>();

  function issue(
    snapshot: HoidRecommendationAuthorizationSnapshot,
    action: HoidAuthorizedReaderAction,
  ): HoidRecommendationActionHandle | null {
    if (!isSnapshot(snapshot) || !isAction(action)) return null;
    const raw = handleFactory();
    if (typeof raw !== "string" || raw.length < 32 || entries.has(raw)) return null;
    entries.set(raw, Object.freeze({
      snapshot: Object.freeze({ ...snapshot }),
      action: Object.freeze({ ...action }),
    }));
    return raw as HoidRecommendationActionHandle;
  }

  /**
   * Resolve and consume atomically from this in-memory registry. Every known
   * handle is deleted before freshness checks, so stale/replayed handles fail
   * closed and cannot be retried after context changes.
   */
  function resolveAndConsume(
    handle: unknown,
    getLiveSnapshot: () => unknown,
  ): HoidActionResolution {
    if (typeof handle !== "string") return { status: "rejected", reason: "unknown-handle" };
    const entry = entries.get(handle);
    if (!entry) return { status: "rejected", reason: "unknown-handle" };
    entries.delete(handle);

    let live: unknown;
    try {
      live = getLiveSnapshot();
    } catch {
      return { status: "rejected", reason: "invalid-live-snapshot" };
    }
    if (!isSnapshot(live)) return { status: "rejected", reason: "invalid-live-snapshot" };
    if (!sameSnapshot(entry.snapshot, live)) return { status: "rejected", reason: "stale-context" };
    return { status: "authorized", action: entry.action };
  }

  return Object.freeze({ issue, resolveAndConsume });
}
