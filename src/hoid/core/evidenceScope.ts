/**
 * Hoid's provider-neutral, metadata-only evidence boundary.
 *
 * This module does not read EPUBs, authenticate manifests, detect semantic
 * spoilers, or establish factual entailment. Unknown or malformed data is denied.
 */

export type ReaderProgress = Readonly<{
  workId: string;
  editionId: string;
  boundaryMapRevision: string;
  progressRevision: string;
  boundaryOrdinal: number;
}>;

export type EvidenceLocator = Readonly<{
  evidenceId: string;
  workId: string;
  editionId: string;
  boundaryMapRevision: string;
  sourceVerified: boolean;
  locatorVerified: boolean;
  startOrdinal: number;
  endOrdinal: number;
}>;

export type ScopeDecision =
  | Readonly<{ allowed: true; evidenceId: string }>
  | Readonly<{
      allowed: false;
      reason:
        | "invalid_input"
        | "scope_mismatch"
        | "unverified_source"
        | "invalid_interval"
        | "beyond_progress";
    }>;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isOrdinal = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const progressKeys = [
  "workId", "editionId", "boundaryMapRevision", "progressRevision", "boundaryOrdinal",
] as const;
const evidenceKeys = [
  "evidenceId", "workId", "editionId", "boundaryMapRevision",
  "sourceVerified", "locatorVerified", "startOrdinal", "endOrdinal",
] as const;

/**
 * Snapshot only plain records with own enumerable data properties.
 * Accessors, custom prototypes, symbols, and proxy inspection failures are denied.
 */
function snapshotRecord<T extends object>(
  input: unknown,
  expectedKeys: readonly string[],
): T | undefined {
  try {
    if (input === null || typeof input !== "object" || Array.isArray(input)) return;
    const proto = Object.getPrototypeOf(input);
    if (proto !== Object.prototype && proto !== null) return;

    const ownKeys = Reflect.ownKeys(input);
    if (ownKeys.length !== expectedKeys.length) return;
    if (ownKeys.some((key) => typeof key !== "string" || !expectedKeys.includes(key))) return;

    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of expectedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) return;
      snapshot[key] = descriptor.value;
    }
    return snapshot as T;
  } catch {
    // Proxy traps and other reflective failures must never escape the boundary.
    return;
  }
}

/** Structural scope check only. Never treat allowed=true as spoiler clearance. */
export function authorizeEvidenceScope(
  progressInput: ReaderProgress,
  evidenceInput: EvidenceLocator,
): ScopeDecision {
  const progress = snapshotRecord<ReaderProgress>(progressInput, progressKeys);
  const evidence = snapshotRecord<EvidenceLocator>(evidenceInput, evidenceKeys);

  if (
    !progress ||
    !evidence ||
    !isNonEmptyString(progress.workId) ||
    !isNonEmptyString(progress.editionId) ||
    !isNonEmptyString(progress.boundaryMapRevision) ||
    !isNonEmptyString(progress.progressRevision) ||
    !isOrdinal(progress.boundaryOrdinal) ||
    !isNonEmptyString(evidence.evidenceId) ||
    !isNonEmptyString(evidence.workId) ||
    !isNonEmptyString(evidence.editionId) ||
    !isNonEmptyString(evidence.boundaryMapRevision) ||
    typeof evidence.sourceVerified !== "boolean" ||
    typeof evidence.locatorVerified !== "boolean" ||
    !isOrdinal(evidence.startOrdinal) ||
    !isOrdinal(evidence.endOrdinal)
  ) {
    return { allowed: false, reason: "invalid_input" };
  }

  if (
    evidence.workId !== progress.workId ||
    evidence.editionId !== progress.editionId ||
    evidence.boundaryMapRevision !== progress.boundaryMapRevision
  ) {
    return { allowed: false, reason: "scope_mismatch" };
  }

  if (!evidence.sourceVerified || !evidence.locatorVerified) {
    return { allowed: false, reason: "unverified_source" };
  }

  if (evidence.startOrdinal > evidence.endOrdinal) {
    return { allowed: false, reason: "invalid_interval" };
  }

  if (evidence.endOrdinal > progress.boundaryOrdinal) {
    return { allowed: false, reason: "beyond_progress" };
  }

  return { allowed: true, evidenceId: evidence.evidenceId };
}
