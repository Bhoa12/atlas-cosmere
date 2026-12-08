/**
 * Publication gate for externally assessed claim support.
 * This module validates assessment coverage and bindings only; it does not
 * determine semantic entailment or authenticate the assessor.
 */
function record(value) {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function data(value, key) {
  const d = Object.getOwnPropertyDescriptor(value, key);
  return d && Object.hasOwn(d, "value") ? d.value : undefined;
}
function text(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function denseArray(value) {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) {
    if (!Object.hasOwn(value, i)) return false;
  }
  return true;
}
function sameSet(a, b) {
  return a.length === b.length && new Set(a).size === a.length &&
    a.every((value) => b.includes(value));
}

/**
 * Require one explicit assessment for every claim, bound to exactly the
 * evidence IDs linked to that claim. Only "supported" permits release.
 *
 * Assessment schema: { claimId, evidenceIds, outcome, assessorId, rubricVersion }
 */
export function gateClaimSupport(claims, linkValidation, assessments) {
  try {
    if (!denseArray(claims) || !record(linkValidation) ||
        data(linkValidation, "valid") !== true ||
        !denseArray(data(linkValidation, "links")) ||
        !denseArray(assessments)) {
      return Object.freeze({ allowed: false, reason: "invalid_input" });
    }

    const claimIds = new Set();
    const expected = new Map();
    for (const claim of claims) {
      if (!record(claim)) return Object.freeze({ allowed: false, reason: "invalid_claim" });
      const id = data(claim, "claimId");
      if (!text(id) || claimIds.has(id)) {
        return Object.freeze({ allowed: false, reason: "invalid_or_duplicate_claim" });
      }
      claimIds.add(id);
      expected.set(id, []);
    }

    for (const link of data(linkValidation, "links")) {
      if (!record(link)) return Object.freeze({ allowed: false, reason: "invalid_link" });
      const claimId = data(link, "claimId");
      const evidenceId = data(link, "evidenceId");
      if (!expected.has(claimId) || !text(evidenceId)) {
        return Object.freeze({ allowed: false, reason: "unknown_link_binding" });
      }
      expected.get(claimId).push(evidenceId);
    }

    const seen = new Set();
    for (const assessment of assessments) {
      if (!record(assessment)) return Object.freeze({ allowed: false, reason: "invalid_assessment" });
      const claimId = data(assessment, "claimId");
      const evidenceIds = data(assessment, "evidenceIds");
      const outcome = data(assessment, "outcome");
      if (!expected.has(claimId) || seen.has(claimId) ||
          !denseArray(evidenceIds) || evidenceIds.some((id) => !text(id)) ||
          !text(data(assessment, "assessorId")) ||
          !text(data(assessment, "rubricVersion"))) {
        return Object.freeze({ allowed: false, reason: "invalid_assessment_binding" });
      }
      if (!sameSet(expected.get(claimId), evidenceIds)) {
        return Object.freeze({ allowed: false, reason: "evidence_binding_mismatch" });
      }
      if (outcome !== "supported") {
        return Object.freeze({ allowed: false, reason: outcome === "contradicted"
          ? "claim_contradicted" : "claim_not_supported" });
      }
      seen.add(claimId);
    }

    if (seen.size !== claimIds.size) {
      return Object.freeze({ allowed: false, reason: "missing_assessment" });
    }
    return Object.freeze({ allowed: true, reason: "all_claims_supported" });
  } catch {
    return Object.freeze({ allowed: false, reason: "invalid_record" });
  }
}
