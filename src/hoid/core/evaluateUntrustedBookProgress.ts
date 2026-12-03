import {
  evaluateBookProgress,
  type EvidenceCoordinate,
  type ReadingProgress,
  type ProgressDecision,
} from "./evaluateBookProgress";

type SafeResult =
  | ProgressDecision
  | Readonly<{ allowed: false; reason: "malformed-input" }>;

/**
 * Untrusted boundary for values crossing from UI/provider code into the
 * book-local progress policy. Accepts plain data records only; accessors,
 * custom prototypes, extra keys, and reflection failures fail closed.
 */
function readDataRecord(
  value: unknown,
  expectedKeys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const keys = Reflect.ownKeys(value);
    if (
      keys.length !== expectedKeys.length ||
      keys.some((key) => typeof key !== "string" || !expectedKeys.includes(key))
    ) {
      return null;
    }

    const record: Record<string, unknown> = Object.create(null);
    for (const key of expectedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        return null;
      }
      record[key] = descriptor.value;
    }
    return record;
  } catch {
    // Proxies can throw from prototype/keys/descriptor traps.
    return null;
  }
}

/**
 * Validates untrusted progress and evidence objects before invoking the
 * policy evaluator. No getter is invoked and hostile reflection fails closed.
 */
export function evaluateUntrustedBookProgress(
  progressInput: unknown,
  evidenceInput: unknown,
): SafeResult {
  const evidence = readDataRecord(evidenceInput, [
    "workId",
    "editionId",
    "manifestRevision",
    "sectionOrdinal",
  ]);
  if (!evidence) return { allowed: false, reason: "malformed-input" };

  let progress: Record<string, unknown> | null = null;
  if (progressInput !== null && progressInput !== undefined) {
    progress = readDataRecord(progressInput, [
      "workId",
      "editionId",
      "manifestRevision",
      "completedThrough",
    ]);
    if (!progress) return { allowed: false, reason: "malformed-input" };
  }

  return evaluateBookProgress(
    progress as ReadingProgress | null,
    evidence as EvidenceCoordinate,
  );
}
