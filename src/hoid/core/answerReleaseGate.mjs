import { authorizeEvidenceScope } from "./evidenceScopeGate.mjs";
import { validateClaimEvidenceLinks } from "./claimEvidenceLinks.mjs";
import { gateClaimSupport } from "./claimSupportGate.mjs";

function dense(values) {
  if (!Array.isArray(values)) return false;
  for (let i = 0; i < values.length; i++) {
    if (!Object.hasOwn(values, i)) return false;
  }
  return true;
}

function readOwnDataRecord(value, requiredKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const result = Object.create(null);
  for (const key of requiredKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
    result[key] = descriptor.value;
  }
  return result;
}

/**
 * Composes existing structural gates into a single fail-closed release decision.
 * This is not a semantic spoiler detector, source authenticator, or assessor.
 */
export function authorizeAnswerRelease(input) {
  try {
    const record = readOwnDataRecord(input, ["progress", "evidenceRecords", "claims", "assessments"]);
    if (!record) return Object.freeze({ allowed: false, reason: "invalid_or_empty_input" });
    const { progress, evidenceRecords, claims, assessments } = record;

    if (!dense(evidenceRecords) || evidenceRecords.length === 0 ||
        !dense(claims) || claims.length === 0 || !dense(assessments)) {
      return Object.freeze({ allowed: false, reason: "invalid_or_empty_input" });
    }

    for (const evidence of evidenceRecords) {
      const scope = authorizeEvidenceScope(progress, evidence);
      if (scope.allowed !== true) {
        return Object.freeze({ allowed: false, reason: "evidence_scope_denied" });
      }
    }

    const links = validateClaimEvidenceLinks(claims, evidenceRecords);
    if (links.valid !== true) {
      return Object.freeze({ allowed: false, reason: "claim_evidence_links_invalid" });
    }

    const support = gateClaimSupport(claims, links, assessments);
    if (support.allowed !== true) {
      return Object.freeze({ allowed: false, reason: "claim_support_denied" });
    }

    return Object.freeze({ allowed: true, reason: "release_gates_passed" });
  } catch {
    return Object.freeze({ allowed: false, reason: "invalid_record" });
  }
}
