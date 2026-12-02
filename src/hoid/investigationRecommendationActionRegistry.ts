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
};

type Entry = Readonly<{
  snapshot: HoidRecommendationAuthorizationSnapshot;
  action: HoidAuthorizedReaderAction;
}>;

export type HoidActionResolution =
  | Readonly<{ status: "authorized"; action: HoidAuthorizedReaderAction }>
  | Readonly<{ status: "rejected"; reason: "unknown-handle" | "stale-context" | "invalid-live-snapshot" }>;

/**
 * Read own data-property values without invoking getters or proxy get traps.
 * Any reflection trap, accessor, unexpected key, or custom prototype fails closed.
 */
function exactDataValues(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length || ownKeys.some(key => typeof key !== "string" || !keys.includes(key))) return null;

    const values: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) return null;
      values[key] = descriptor.value;
    }
    return values;
  } catch {
    return null;
  }
}

function copySnapshot(value: unknown): HoidRecommendationAuthorizationSnapshot | null {
  const s = exactDataValues(value, [
    "subjectFingerprint", "progressRevision", "scopeFingerprint",
    "editorialRevision", "navigationManifestRevision",
  ]);
  if (!s ||
      typeof s.subjectFingerprint !== "string" || s.subjectFingerprint.length === 0 ||
      !Number.isSafeInteger(s.progressRevision) || (s.progressRevision as number) < 0 ||
      typeof s.scopeFingerprint !== "string" || s.scopeFingerprint.length === 0 ||
      typeof s.editorialRevision !== "string" || s.editorialRevision.length === 0 ||
      typeof s.navigationManifestRevision !== "string" || s.navigationManifestRevision.length === 0) return null;

  return Object.freeze({
    subjectFingerprint: s.subjectFingerprint,
    progressRevision: s.progressRevision as number,
    scopeFingerprint: s.scopeFingerprint,
    editorialRevision: s.editorialRevision,
    navigationManifestRevision: s.navigationManifestRevision,
  });
}

function copyAction(value: unknown): HoidAuthorizedReaderAction | null {
  const a = exactDataValues(value, ["kind", "editionId", "locatorId", "unitOrdinal"]);
  if (!a ||
      a.kind !== "open-verified-location" ||
      typeof a.editionId !== "string" || a.editionId.length === 0 ||
      typeof a.locatorId !== "string" || a.locatorId.length === 0 ||
      !Number.isSafeInteger(a.unitOrdinal) || (a.unitOrdinal as number) < 0) return null;

  return Object.freeze({
    kind: "open-verified-location",
    editionId: a.editionId,
    locatorId: a.locatorId,
    unitOrdinal: a.unitOrdinal as number,
  });
}

function sameSnapshot(a: HoidRecommendationAuthorizationSnapshot, b: HoidRecommendationAuthorizationSnapshot): boolean {
  return a.subjectFingerprint === b.subjectFingerprint &&
    a.progressRevision === b.progressRevision &&
    a.scopeFingerprint === b.scopeFingerprint &&
    a.editorialRevision === b.editorialRevision &&
    a.navigationManifestRevision === b.navigationManifestRevision;
}

/**
 * Create a session-local registry. handleFactory MUST return unpredictable,
 * unique values from a cryptographically secure source (for example,
 * crypto.randomUUID in the host). This module intentionally has no global
 * randomness or browser dependency.
 */
export function createHoidRecommendationActionRegistry(handleFactory: () => string) {
  const entries = new Map<string, Entry>();
  // Keep consumed values reserved for the lifetime of this registry. Otherwise
  // a faulty factory could reissue a previously consumed bearer handle.
  const issued = new Set<string>();

  function issue(
    snapshot: HoidRecommendationAuthorizationSnapshot,
    action: HoidAuthorizedReaderAction,
  ): HoidRecommendationActionHandle | null {
    const safeSnapshot = copySnapshot(snapshot);
    const safeAction = copyAction(action);
    if (!safeSnapshot || !safeAction) return null;

    let raw: unknown;
    try {
      raw = handleFactory();
    } catch {
      return null;
    }
    if (typeof raw !== "string" || raw.length < 32 || issued.has(raw)) return null;
    issued.add(raw);
    entries.set(raw, Object.freeze({ snapshot: safeSnapshot, action: safeAction }));
    return raw as HoidRecommendationActionHandle;
  }

  /**
   * Resolve and consume atomically from this in-memory registry. Every known
   * handle is deleted before freshness checks, so stale/replayed handles fail
   * closed and cannot be retried after context changes.
   */
  function resolveAndConsume(handle: unknown, getLiveSnapshot: () => unknown): HoidActionResolution {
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
    const safeLive = copySnapshot(live);
    if (!safeLive) return { status: "rejected", reason: "invalid-live-snapshot" };
    if (!sameSnapshot(entry.snapshot, safeLive)) return { status: "rejected", reason: "stale-context" };
    return { status: "authorized", action: entry.action };
  }

  return Object.freeze({ issue, resolveAndConsume });
}
