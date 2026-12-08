/**
 * Structural claim-to-evidence link validator.
 * Does not establish truth, source authenticity, or spoiler authorization.
 */
function plainRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Claims must cite at least one known evidence ID. Evidence IDs must be unique.
 * Returns only a decision and normalized link pairs, not source payloads.
 */
export function validateClaimEvidenceLinks(claims, evidenceRecords) {
  try {
    if (!Array.isArray(claims) || !Array.isArray(evidenceRecords)) {
      return Object.freeze({ valid: false, reason: "invalid_collections" });
    }

    const evidenceIds = new Set();
    for (const record of evidenceRecords) {
      if (!plainRecord(record)) return Object.freeze({ valid: false, reason: "invalid_evidence_record" });
      const id = ownData(record, "evidenceId");
      if (!nonEmptyString(id)) return Object.freeze({ valid: false, reason: "invalid_evidence_id" });
      if (evidenceIds.has(id)) return Object.freeze({ valid: false, reason: "duplicate_evidence_id" });
      evidenceIds.add(id);
    }

    const claimIds = new Set();
    const links = [];
    for (const claim of claims) {
      if (!plainRecord(claim)) return Object.freeze({ valid: false, reason: "invalid_claim" });
      const claimId = ownData(claim, "claimId");
      const refs = ownData(claim, "evidenceIds");
      if (!nonEmptyString(claimId)) return Object.freeze({ valid: false, reason: "invalid_claim_id" });
      if (claimIds.has(claimId)) return Object.freeze({ valid: false, reason: "duplicate_claim_id" });
      claimIds.add(claimId);
      if (!Array.isArray(refs) || refs.length === 0) {
        return Object.freeze({ valid: false, reason: "claim_without_evidence" });
      }
      const seen = new Set();
      for (const evidenceId of refs) {
        if (!nonEmptyString(evidenceId)) return Object.freeze({ valid: false, reason: "invalid_evidence_reference" });
        if (seen.has(evidenceId)) return Object.freeze({ valid: false, reason: "duplicate_evidence_reference" });
        if (!evidenceIds.has(evidenceId)) return Object.freeze({ valid: false, reason: "unknown_evidence_reference" });
        seen.add(evidenceId);
        links.push(Object.freeze({ claimId, evidenceId }));
      }
    }
    return Object.freeze({ valid: true, reason: "links_valid", links: Object.freeze(links) });
  } catch {
    return Object.freeze({ valid: false, reason: "invalid_record" });
  }
}
