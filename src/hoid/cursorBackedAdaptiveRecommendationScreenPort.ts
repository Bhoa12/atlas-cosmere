import { projectHoidCursorProgressToUnitProgress } from "./cursorBackedUnitProgressStore";
import {
  createHoidTrustedAdaptiveReadingRecommendationScreenPort,
  type HoidTrustedAdaptiveReadingRecommendationScreenPort,
} from "./trustedAdaptiveReadingRecommendationScreenPort";
import {
  isHoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenPort,
} from "./trustedCuratedPathRecommendationScreenPort";

/**
 * Read-only bridge from Atlas's durable cursor-v2 ledger to the exact-unit
 * v3 recommendation contract. It never creates or mutates a second ledger.
 */
export type HoidCursorBackedAdaptiveRecommendationScreenPortConfig = Readonly<{
  refreshCursorProgress(): unknown | Promise<unknown>;
  curatedPathPort?: HoidTrustedCuratedPathRecommendationScreenPort;
  readPreferences?: () => unknown | Promise<unknown>;
}>;

const REQUIRED_KEYS = Object.freeze(["refreshCursorProgress"]);
const OPTIONAL_KEYS = Object.freeze(["curatedPathPort", "readPreferences"]);

function exactRecord(
  value: unknown,
  required: readonly string[],
  optional: readonly string[],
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

/**
 * Each recommendation read reloads the existing cursor ledger, validates its
 * edition-bound cursors, and projects that same snapshot to exact-unit v3.
 * The underlying adaptive port performs its own before/after freshness check.
 */
export function createHoidCursorBackedAdaptiveRecommendationScreenPort(
  configInput: unknown,
): HoidTrustedAdaptiveReadingRecommendationScreenPort | null {
  const raw = exactRecord(configInput, REQUIRED_KEYS, OPTIONAL_KEYS);
  if (!raw || typeof raw.refreshCursorProgress !== "function") return null;

  const hasCuratedPathPort = Object.prototype.hasOwnProperty.call(raw, "curatedPathPort");
  if (hasCuratedPathPort &&
    !isHoidTrustedCuratedPathRecommendationScreenPort(raw.curatedPathPort)) return null;

  const hasPreferences = Object.prototype.hasOwnProperty.call(raw, "readPreferences");
  if (hasPreferences && typeof raw.readPreferences !== "function") return null;

  const refreshCursorProgress =
    (raw.refreshCursorProgress as () => unknown | Promise<unknown>).bind(configInput);
  const readPreferences = hasPreferences
    ? (raw.readPreferences as () => unknown | Promise<unknown>).bind(configInput)
    : undefined;

  const readProgress = async (): Promise<unknown> => {
    const cursorSnapshot = await refreshCursorProgress();
    const projection = projectHoidCursorProgressToUnitProgress(cursorSnapshot);
    return projection.status === "ready" ? projection.snapshot : null;
  };

  return createHoidTrustedAdaptiveReadingRecommendationScreenPort(Object.freeze({
    readProgress,
    ...(hasCuratedPathPort
      ? { curatedPathPort: raw.curatedPathPort as HoidTrustedCuratedPathRecommendationScreenPort }
      : {}),
    ...(readPreferences ? { readPreferences } : {}),
  }));
}
