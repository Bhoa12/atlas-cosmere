/**
 * Deterministic final spoiler decision combiner.
 * This consumes attestations from independent trusted checks; it does not
 * inspect prose, authenticate sources, or infer reading order.
 */
function record(value) {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function data(recordValue, key) {
  const descriptor = Object.getOwnPropertyDescriptor(recordValue, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}
function result(status, reason) {
  return Object.freeze({ status, reason });
}

const REQUIRED = ["progressCurrent", "provenanceVerified", "boundaryAuthorized"];
/**
 * Input is a plain record containing the three required boolean attestations
 * and spoilerAssessment: "clear" | "detected" | "indeterminate".
 * Only explicit positive attestations and "clear" can return allow.
 */
export function decideSpoilerRelease(input) {
  try {
    if (!record(input)) return result("abstain", "POLICY_INPUT_INVALID");
    for (const key of REQUIRED) {
      const value = data(input, key);
      if (typeof value !== "boolean") return result("abstain", "POLICY_INPUT_INVALID");
      if (value === false) {
        if (key === "boundaryAuthorized") return result("deny_spoiler", "SPOILER_BOUNDARY_EXCEEDED");
        if (key === "provenanceVerified") return result("deny_unverified", "PROVENANCE_UNVERIFIED");
        return result("abstain", "PROGRESS_STALE");
      }
    }
    const assessment = data(input, "spoilerAssessment");
    if (assessment === "detected") return result("deny_spoiler", "SPOILER_DETECTED");
    if (assessment === "indeterminate") return result("abstain", "DETECTOR_INDETERMINATE");
    if (assessment !== "clear") return result("abstain", "POLICY_INPUT_INVALID");
    return result("allow", "ALL_REQUIRED_CHECKS_PASSED");
  } catch {
    return result("abstain", "POLICY_INPUT_INVALID");
  }
}
