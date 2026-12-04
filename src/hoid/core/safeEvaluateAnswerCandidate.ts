import {
  evaluateAnswerCandidate,
  type AnswerCandidate,
  type AnswerGateResult,
} from "./evaluateAnswerCandidate.ts";

/**
 * Runtime-safe boundary for host/provider-shaped values.
 * The underlying evaluator remains pure; hostile getters/proxies are converted
 * into a denial rather than escaping into the response pipeline.
 */
export function safelyEvaluateAnswerCandidate(
  candidate: AnswerCandidate,
): AnswerGateResult | { allowed: false; reason: "invalid-input" } {
  try {
    return evaluateAnswerCandidate(candidate);
  } catch {
    return { allowed: false, reason: "invalid-input" };
  }
}
