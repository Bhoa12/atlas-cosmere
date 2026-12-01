import {
  buildHoidAdaptiveReadingRecommendations,
  type HoidAdaptiveCuratedPathState,
  type HoidAdaptiveNextWorkRecommendation,
  type HoidAdaptiveResumeRecommendation,
} from "./adaptiveReadingRecommendations";
import {
  awaitHoidOperationWithSignal,
  isHoidOperationCancelled,
} from "./abortableOperation";
import { sha256Hex } from "./sha256";
import { getDefaultHoidReaderRecommendationPreferences } from "./readerRecommendationPreferences";
import {
  isHoidCuratedPathRecommendationDisplayProjection,
  type HoidCuratedPathRecommendationDisplayProjection,
} from "./curatedPathRecommendationDisplayProjection";
import {
  isHoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenResult,
} from "./trustedCuratedPathRecommendationScreenPort";
import {
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressSnapshot,
} from "./unitProgressLedger";

export type HoidAdaptiveReadingRecommendationCrossWorkStatus =
  | Readonly<{ status: "not-configured" }>
  | Readonly<{
      status: "withheld";
      reason:
        | "cancelled"
        | "port-disposed"
        | "source-unavailable"
        | "trust-anchor-unavailable"
        | "invalid-validation-context"
        | "plan-revalidation-failed"
        | "unsafe-display-data"
        | "source-withheld"
        | "invalid-projection"
        | "stale-progress"
        | "invalid-preferences";
    }>
  | Readonly<{ status: "ready" }>;

export type HoidAdaptiveReadingRecommendationDisplayProjection = Readonly<{
  schemaVersion: 1;
  kind: "adaptive-reading-recommendation-screen";
  status: "ready" | "empty";
  resumeItems: readonly HoidAdaptiveResumeRecommendation[];
  nextWorkItems: readonly HoidAdaptiveNextWorkRecommendation[];
  crossWorkPath: HoidAdaptiveReadingRecommendationCrossWorkStatus;
  reason?: "no-active-work-and-no-approved-path";
}>;

export type HoidTrustedAdaptiveReadingRecommendationScreenResult =
  | Readonly<{
      status: "ready" | "empty";
      display: HoidAdaptiveReadingRecommendationDisplayProjection;
    }>
  | Readonly<{
      status: "withheld";
      reason:
        | "cancelled"
        | "port-disposed"
        | "progress-unavailable"
        | "progress-changed"
        | "invalid-progress"
        | "invalid-composer-result";
    }>;

export type HoidTrustedAdaptiveReadingRecommendationScreenPort = Readonly<{
  /**
   * Reloads authoritative progress, asks the trusted route port for a fresh
   * signed projection, and checks progress again before returning display data.
   * The UI cannot supply progress, routes, signatures, evidence or locators.
   */
  present(signal?: AbortSignal): Promise<HoidTrustedAdaptiveReadingRecommendationScreenResult>;
  dispose(): void;
}>;

export type HoidTrustedAdaptiveReadingRecommendationScreenPortConfig = Readonly<{
  /** Host-owned read of the authoritative exact-unit v3 progress snapshot. */
  readProgress(signal?: AbortSignal): unknown | Promise<unknown>;
  /** Optional branded host port; it independently reloads and revalidates signed route material. */
  curatedPathPort?: HoidTrustedCuratedPathRecommendationScreenPort;
  /** Optional local-only preference reader. Preferences never leave this composition boundary. */
  readPreferences?(): unknown | Promise<unknown>;
}>;

const PORTS = new WeakSet<object>();
const DISPLAY_PROJECTIONS = new WeakSet<object>();
const DISPLAY_PROGRESS = new WeakMap<object, string>();
const DISPLAY_REVISION = new WeakMap<object, number>();
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const CONFIG_REQUIRED = Object.freeze(["readProgress"]);
const CONFIG_OPTIONAL = Object.freeze(["curatedPathPort", "readPreferences"]);
const ROUTE_WITHHELD_REASONS = new Set([
  "cancelled",
  "port-disposed",
  "source-unavailable",
  "trust-anchor-unavailable",
  "invalid-validation-context",
  "plan-revalidation-failed",
  "unsafe-display-data",
]);

type Config = Readonly<{
  readProgress: (signal?: AbortSignal) => unknown | Promise<unknown>;
  curatedPathPort?: HoidTrustedCuratedPathRecommendationScreenPort;
  readPreferences?: () => unknown | Promise<unknown>;
}>;

function exactRecord(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set([...required, ...optional]);
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.has(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    if (required.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function canonicalConfig(value: unknown): Config | null {
  const raw = exactRecord(value, CONFIG_REQUIRED, CONFIG_OPTIONAL);
  if (!raw || typeof raw.readProgress !== "function") return null;
  const hasCuratedPort = Object.prototype.hasOwnProperty.call(raw, "curatedPathPort");
  if (hasCuratedPort &&
    !isHoidTrustedCuratedPathRecommendationScreenPort(raw.curatedPathPort)) return null;
  const hasPreferences = Object.prototype.hasOwnProperty.call(raw, "readPreferences");
  if (hasPreferences && typeof raw.readPreferences !== "function") return null;
  return Object.freeze({
    readProgress: (raw.readProgress as Config["readProgress"]).bind(value),
    ...(hasCuratedPort
      ? { curatedPathPort: raw.curatedPathPort as HoidTrustedCuratedPathRecommendationScreenPort }
      : {}),
    ...(hasPreferences
      ? { readPreferences: (raw.readPreferences as NonNullable<Config["readPreferences"]>).bind(value) }
      : {}),
  });
}

function progressSnapshot(value: unknown): HoidUnitProgressSnapshot | null {
  const validation = validateHoidUnitProgressSnapshot(value);
  return validation.status === "valid" ? validation.snapshot : null;
}

function progressFingerprint(snapshot: HoidUnitProgressSnapshot): string {
  return sha256Hex(JSON.stringify(snapshot));
}

function routeResult(value: unknown): HoidTrustedCuratedPathRecommendationScreenResult | null {
  const raw = exactRecord(value, ["status"], ["items", "reason"]);
  if (!raw || typeof raw.status !== "string") return null;
  if (raw.status === "ready") {
    return isHoidCuratedPathRecommendationDisplayProjection(value)
      ? value as HoidCuratedPathRecommendationDisplayProjection
      : null;
  }
  if (raw.status === "withheld" &&
    typeof raw.reason === "string" &&
    ROUTE_WITHHELD_REASONS.has(raw.reason)) {
    return value as HoidTrustedCuratedPathRecommendationScreenResult;
  }
  return null;
}

function crossWorkStatus(
  portConfigured: boolean,
  route: HoidTrustedCuratedPathRecommendationScreenResult | null,
  composerPath: HoidAdaptiveCuratedPathState,
): HoidAdaptiveReadingRecommendationCrossWorkStatus {
  if (!portConfigured) return Object.freeze({ status: "not-configured" });
  if (!route || route.status === "withheld") {
    const routeReason = route?.status === "withheld" ? route.reason : "invalid-projection";
    const reason = routeReason === "invalid-input" ? "invalid-projection" : routeReason;
    return Object.freeze({ status: "withheld", reason });
  }
  if (composerPath.status === "ready") return Object.freeze({ status: "ready" });
  if (composerPath.status === "withheld") {
    return Object.freeze({ status: "withheld", reason: composerPath.reason });
  }
  return Object.freeze({ status: "withheld", reason: "invalid-projection" });
}

function registerDisplay(
  projection: HoidAdaptiveReadingRecommendationDisplayProjection,
  fingerprint: string,
  revision: number,
): HoidAdaptiveReadingRecommendationDisplayProjection {
  DISPLAY_PROJECTIONS.add(projection as object);
  DISPLAY_PROGRESS.set(projection as object, fingerprint);
  DISPLAY_REVISION.set(projection as object, revision);
  return projection;
}

/** Runtime brand: plain JSON or a structurally forged screen projection is not trusted. */
export function isHoidAdaptiveReadingRecommendationDisplayProjection(
  value: unknown,
): value is HoidAdaptiveReadingRecommendationDisplayProjection {
  return value !== null && typeof value === "object" &&
    DISPLAY_PROJECTIONS.has(value as object);
}

/** A display projection is current only for the exact validated progress snapshot that produced it. */
export function isHoidAdaptiveReadingRecommendationDisplayProjectionForProgress(
  value: unknown,
  progressInput: unknown,
): value is HoidAdaptiveReadingRecommendationDisplayProjection {
  if (!isHoidAdaptiveReadingRecommendationDisplayProjection(value)) return false;
  const snapshot = progressSnapshot(progressInput);
  return snapshot !== null &&
    DISPLAY_PROGRESS.get(value as object) === progressFingerprint(snapshot) &&
    DISPLAY_REVISION.get(value as object) === snapshot.revision;
}

/**
 * Internal composition guard: bind a branded recommendation projection to the
 * exact revision and fingerprint later minted by the trusted answer host.
 * Neither value is copied into the display document or provider context.
 */
export function isHoidAdaptiveReadingRecommendationDisplayProjectionForProgressBinding(
  value: unknown,
  revision: number,
  fingerprint: string,
): value is HoidAdaptiveReadingRecommendationDisplayProjection {
  if (!isHoidAdaptiveReadingRecommendationDisplayProjection(value) ||
    !Number.isSafeInteger(revision) || revision < 0 ||
    typeof fingerprint !== "string" || !SHA256_PATTERN.test(fingerprint)) return false;
  return DISPLAY_REVISION.get(value as object) === revision &&
    DISPLAY_PROGRESS.get(value as object) === fingerprint;
}

/**
 * Composes the Run 427 domain recommendation result behind a trusted screen
 * boundary. Cross-work items can only arrive through the separately branded,
 * signed route port. Exact-unit resume items come from the authoritative v3
 * ledger. Progress is read both before and after route/preferences work.
 */
export function createHoidTrustedAdaptiveReadingRecommendationScreenPort(
  configInput: unknown,
): HoidTrustedAdaptiveReadingRecommendationScreenPort | null {
  const config = canonicalConfig(configInput);
  if (!config) return null;

  let disposed = false;
  let generation = 0;
  const port: HoidTrustedAdaptiveReadingRecommendationScreenPort = Object.freeze({
    async present(signal?: AbortSignal): Promise<HoidTrustedAdaptiveReadingRecommendationScreenResult> {
      if (disposed) return Object.freeze({ status: "withheld", reason: "port-disposed" });
      if (signal?.aborted) return Object.freeze({ status: "withheld", reason: "cancelled" });
      const currentGeneration = ++generation;
      const current = (): boolean => !disposed && currentGeneration === generation && !signal?.aborted;

      let firstRaw: unknown;
      try {
        firstRaw = await awaitHoidOperationWithSignal(
          () => config.readProgress(signal),
          signal,
        );
      } catch (error) {
        return Object.freeze({
          status: "withheld",
          reason: isHoidOperationCancelled(error) || signal?.aborted || disposed
            ? disposed ? "port-disposed" : "cancelled"
            : "progress-unavailable",
        });
      }
      if (!current()) return Object.freeze({
        status: "withheld",
        reason: disposed ? "port-disposed" : "cancelled",
      });
      const firstSnapshot = progressSnapshot(firstRaw);
      if (!firstSnapshot) return Object.freeze({ status: "withheld", reason: "invalid-progress" });
      const firstFingerprint = progressFingerprint(firstSnapshot);

      let route: HoidTrustedCuratedPathRecommendationScreenResult | null = null;
      if (config.curatedPathPort) {
        try {
          const rawRoute = await awaitHoidOperationWithSignal(
            () => config.curatedPathPort!.present(signal),
            signal,
          );
          route = routeResult(rawRoute);
        } catch (error) {
          if (isHoidOperationCancelled(error) || signal?.aborted || disposed) {
            return Object.freeze({
              status: "withheld",
              reason: disposed ? "port-disposed" : "cancelled",
            });
          }
          route = Object.freeze({ status: "withheld", reason: "source-unavailable" });
        }
        if (!current()) return Object.freeze({
          status: "withheld",
          reason: disposed ? "port-disposed" : "cancelled",
        });
      }

      let preferencesInput: unknown = getDefaultHoidReaderRecommendationPreferences();
      if (config.readPreferences) {
        try {
          preferencesInput = await awaitHoidOperationWithSignal(
            () => config.readPreferences!(),
            signal,
          );
        } catch (error) {
          if (isHoidOperationCancelled(error) || signal?.aborted || disposed) {
            return Object.freeze({
              status: "withheld",
              reason: disposed ? "port-disposed" : "cancelled",
            });
          }
          // Invalid local preferences withhold cross-work ranking, not safe resume items.
          preferencesInput = null;
        }
      }
      if (!current()) return Object.freeze({
        status: "withheld",
        reason: disposed ? "port-disposed" : "cancelled",
      });

      let latestRaw: unknown;
      try {
        latestRaw = await awaitHoidOperationWithSignal(
          () => config.readProgress(signal),
          signal,
        );
      } catch (error) {
        return Object.freeze({
          status: "withheld",
          reason: isHoidOperationCancelled(error) || signal?.aborted || disposed
            ? disposed ? "port-disposed" : "cancelled"
            : "progress-unavailable",
        });
      }
      if (!current()) return Object.freeze({
        status: "withheld",
        reason: disposed ? "port-disposed" : "cancelled",
      });
      const latestSnapshot = progressSnapshot(latestRaw);
      if (!latestSnapshot) return Object.freeze({ status: "withheld", reason: "invalid-progress" });
      if (progressFingerprint(latestSnapshot) !== firstFingerprint ||
        latestSnapshot.revision !== firstSnapshot.revision) {
        return Object.freeze({ status: "withheld", reason: "progress-changed" });
      }

      const trustedProjection = route?.status === "ready" ? route : undefined;
      const composed = buildHoidAdaptiveReadingRecommendations(
        firstSnapshot,
        trustedProjection,
        preferencesInput,
      );
      if (composed.status === "withheld") {
        return Object.freeze({
          status: "withheld",
          reason: composed.reason === "invalid-progress"
            ? "invalid-progress"
            : "invalid-composer-result",
        });
      }

      const pathStatus = crossWorkStatus(
        config.curatedPathPort !== undefined,
        route,
        composed.curatedPath,
      );
      const display = registerDisplay(Object.freeze({
        schemaVersion: 1,
        kind: "adaptive-reading-recommendation-screen",
        status: composed.status,
        resumeItems: composed.resumeItems,
        nextWorkItems: composed.nextWorkItems,
        crossWorkPath: pathStatus,
        ...(composed.status === "empty"
          ? { reason: "no-active-work-and-no-approved-path" as const }
          : {}),
      }), firstFingerprint, firstSnapshot.revision);

      return Object.freeze({ status: composed.status, display });
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      generation += 1;
    },
  });
  PORTS.add(port as object);
  return port;
}

export function isHoidTrustedAdaptiveReadingRecommendationScreenPort(
  value: unknown,
): value is HoidTrustedAdaptiveReadingRecommendationScreenPort {
  return value !== null && typeof value === "object" &&
    PORTS.has(value as object);
}
