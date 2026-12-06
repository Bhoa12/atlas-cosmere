/**
 * Rejects answers generated for a superseded request or reader checkpoint.
 *
 * This is a publication-time freshness guard, not a spoiler policy. Call it
 * after structural/evidence validation and immediately before rendering.
 */
export type AnswerFreshnessContext = {
  requestId: string;
  progressRevision: string;
};

export type FreshnessResult =
  | { current: true }
  | { current: false; reason: "invalid-context" | "stale-request" | "stale-progress" };

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export function checkAnswerFreshness(
  answer: unknown,
  current: AnswerFreshnessContext,
): FreshnessResult {
  if (
    !current ||
    !nonEmpty(current.requestId) ||
    !nonEmpty(current.progressRevision)
  ) {
    return { current: false, reason: "invalid-context" };
  }

  if (
    !answer ||
    typeof answer !== "object" ||
    Array.isArray(answer) ||
    !nonEmpty((answer as Record<string, unknown>).requestId) ||
    !nonEmpty((answer as Record<string, unknown>).progressRevision)
  ) {
    return { current: false, reason: "invalid-context" };
  }

  const candidate = answer as Record<string, unknown>;
  if (candidate.requestId !== current.requestId) {
    return { current: false, reason: "stale-request" };
  }
  if (candidate.progressRevision !== current.progressRevision) {
    return { current: false, reason: "stale-progress" };
  }

  return { current: true };
}
