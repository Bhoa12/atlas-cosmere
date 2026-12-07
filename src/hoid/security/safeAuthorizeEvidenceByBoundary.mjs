import { authorizeEvidenceByBoundary } from "./authorizeEvidenceByBoundary.mjs";

/**
 * Exception-contained facade for untrusted boundary-gate inputs.
 * Any inspection failure produces no authorized evidence.
 */
export function safeAuthorizeEvidenceByBoundary(input) {
  try {
    const result = authorizeEvidenceByBoundary(input);
    if (!result || !Array.isArray(result.authorized) || !Array.isArray(result.rejected) ||
        typeof result.reason !== "string") {
      return { authorized: [], rejected: [], reason: "invalid_gate_result" };
    }
    return result;
  } catch {
    return { authorized: [], rejected: [], reason: "inspection_failed" };
  }
}
