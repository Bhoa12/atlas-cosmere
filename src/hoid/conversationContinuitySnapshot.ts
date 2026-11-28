import {
  isHoidConversationTurnEnvelope,
  type HoidConversationTurnEnvelope,
} from "./conversationTurnEnvelope";
import {
  isHoidConversationProgressScope,
  sameHoidConversationProgressScope,
  type HoidConversationProgressScope,
} from "./conversationHistoryPolicy";
import {
  isHoidNarrativeRecommendationEnvelope,
  type HoidNarrativeRecommendationEnvelope,
} from "./recommendationEnvelope";

/**
 * Ephemeral aggregate for one live Hoid screen context. It may contain the
 * latest visible turn, current recommendations, or both, but every component
 * must share the exact same progress revision and fingerprint.
 *
 * This snapshot is a presentation consistency boundary, never an authorization
 * grant. Recommendation authorities still own eligibility and spoiler checks;
 * reader handoffs remain private and are revalidated independently.
 */
export type HoidConversationContinuitySnapshot = Readonly<{
  schemaVersion: 1;
  status: "ready";
  progressScope: HoidConversationProgressScope;
  turn?: HoidConversationTurnEnvelope;
  recommendations?: readonly HoidNarrativeRecommendationEnvelope[];
}>;

const CONTINUITY_SNAPSHOTS = new WeakSet<object>();

function exactRecordWithOptional(
  value: unknown,
  required: readonly string[],
  optional: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set([...required, ...optional]);
    const keys = Reflect.ownKeys(value);
    if (keys.length < required.length || keys.length > allowed.size) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.has(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return required.every(key => Object.prototype.hasOwnProperty.call(result, key))
      ? result
      : null;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
        Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) ||
          Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

/**
 * Compose only locally branded projections. At most one recommendation of
 * each kind is accepted, and all components must match the current progress.
 */
export function createHoidConversationContinuitySnapshot(
  input: unknown,
): HoidConversationContinuitySnapshot | null {
  const record = exactRecordWithOptional(
    input,
    ["progressScope"],
    ["turn", "recommendations"],
  );
  if (!record) return null;
  const rawProgressScope = record.progressScope;
  if (!isHoidConversationProgressScope(rawProgressScope)) return null;

  const progressScope = Object.freeze({
    revision: rawProgressScope.revision,
    fingerprint: rawProgressScope.fingerprint,
  });

  let turn: HoidConversationTurnEnvelope | undefined;
  if (Object.prototype.hasOwnProperty.call(record, "turn")) {
    const candidateTurn = record.turn;
    if (!isHoidConversationTurnEnvelope(candidateTurn) ||
        !sameHoidConversationProgressScope(candidateTurn.progressScope, progressScope)) return null;
    turn = candidateTurn;
  }

  let recommendations: readonly HoidNarrativeRecommendationEnvelope[] | undefined;
  if (Object.prototype.hasOwnProperty.call(record, "recommendations")) {
    const entries = denseArray(record.recommendations, 1, 3);
    if (!entries) return null;
    const seenKinds = new Set<string>();
    const canonical: HoidNarrativeRecommendationEnvelope[] = [];
    for (const entry of entries) {
      if (!isHoidNarrativeRecommendationEnvelope(entry) ||
          !sameHoidConversationProgressScope(entry.progressScope, progressScope) ||
          seenKinds.has(entry.kind)) return null;
      seenKinds.add(entry.kind);
      canonical.push(entry);
    }
    recommendations = Object.freeze(canonical);
  }

  if (!turn && !recommendations) return null;

  const snapshot: HoidConversationContinuitySnapshot = Object.freeze({
    schemaVersion: 1,
    status: "ready",
    progressScope,
    ...(turn ? { turn } : {}),
    ...(recommendations ? { recommendations } : {}),
  });
  CONTINUITY_SNAPSHOTS.add(snapshot);
  return snapshot;
}

/** Runtime brand used by UI and transient-session boundaries. */
export function isHoidConversationContinuitySnapshot(
  value: unknown,
): value is HoidConversationContinuitySnapshot {
  return value !== null && typeof value === "object" &&
    CONTINUITY_SNAPSHOTS.has(value as object);
}
