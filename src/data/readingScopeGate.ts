export type ReadingPosition = {
  workId: string;
  /** Stable, edition-specific ordinal; never compare ordinals across works. */
  unit: number;
};

export type ReadingScope = {
  /** The reader's current position for each work, keyed by stable work ID. */
  progressByWork: Readonly<Record<string, number | undefined>>;
  /** Optional explicit grants for spoiler-enabled works. */
  grantsByWork?: Readonly<Record<string, number | undefined>>;
};

export type EvidenceLocator = {
  workId: string;
  unit: number;
  sourceId: string;
};

export type ScopeDecision =
  | { allowed: true; reason: "within-progress" | "explicit-grant" | "authorized-set" }
  | {
      allowed: false;
      reason:
        | "invalid-locator"
        | "unknown-work"
        | "invalid-progress"
        | "beyond-progress"
        | "beyond-grant";
    };

/**
 * Fail-closed authorization for a single evidence locator.
 * This is metadata-only: it does not establish that the source passage exists,
 * is accurate, or supports a generated claim.
 */
export function authorizeEvidenceScope(
  scope: ReadingScope,
  evidence: EvidenceLocator,
): ScopeDecision {
  if (
    !evidence ||
    typeof evidence.workId !== "string" ||
    evidence.workId.trim().length === 0 ||
    typeof evidence.sourceId !== "string" ||
    evidence.sourceId.trim().length === 0 ||
    !Number.isSafeInteger(evidence.unit) ||
    evidence.unit < 1
  ) {
    return { allowed: false, reason: "invalid-locator" };
  }

  const progress = scope?.progressByWork?.[evidence.workId];
  if (progress === undefined) {
    return { allowed: false, reason: "unknown-work" };
  }
  if (!Number.isSafeInteger(progress) || progress < 1) {
    return { allowed: false, reason: "invalid-progress" };
  }
  if (evidence.unit <= progress) {
    return { allowed: true, reason: "within-progress" };
  }

  const grant = scope.grantsByWork?.[evidence.workId];
  if (grant === undefined) {
    return { allowed: false, reason: "beyond-progress" };
  }
  if (!Number.isSafeInteger(grant) || grant < progress) {
    return { allowed: false, reason: "invalid-progress" };
  }
  if (evidence.unit <= grant) {
    return { allowed: true, reason: "explicit-grant" };
  }
  return { allowed: false, reason: "beyond-grant" };
}

/** Every locator must independently pass; empty evidence sets are denied. */
export function authorizeEvidenceSet(
  scope: ReadingScope,
  evidence: readonly EvidenceLocator[],
): ScopeDecision {
  if (!Array.isArray(evidence) || evidence.length === 0) {
    return { allowed: false, reason: "invalid-locator" };
  }
  for (const locator of evidence) {
    const decision = authorizeEvidenceScope(scope, locator);
    if (!decision.allowed) return decision;
  }
  return { allowed: true, reason: "authorized-set" };
}
