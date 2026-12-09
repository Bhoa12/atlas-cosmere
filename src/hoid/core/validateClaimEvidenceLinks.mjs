/**
 * Validate structural claim-to-evidence links before spoiler authorization.
 * This module does not verify truth, source access, or spoiler safety.
 */
const isRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export function validateClaimEvidenceLinks({ claims, evidences } = {}) {
  if (!Array.isArray(claims) || !Array.isArray(evidences)) {
    return { status: "abstain", reason: "invalid_input" };
  }

  const evidenceById = new Map();
  for (const evidence of evidences) {
    if (!isRecord(evidence) || typeof evidence.id !== "string" ||
        evidence.id.length === 0 || evidenceById.has(evidence.id)) {
      return { status: "deny_unverified", reason: "invalid_or_duplicate_evidence" };
    }
    evidenceById.set(evidence.id, evidence);
  }

  const claimIds = new Set();
  for (const claim of claims) {
    if (!isRecord(claim) || typeof claim.id !== "string" || !claim.id ||
        claimIds.has(claim.id) || !Array.isArray(claim.evidenceIds) ||
        claim.evidenceIds.length === 0 ||
        claim.evidenceIds.some(id => typeof id !== "string" || !evidenceById.has(id))) {
      return { status: "deny_unverified", reason: "claim_without_valid_evidence" };
    }
    claimIds.add(claim.id);
  }

  for (const evidence of evidenceById.values()) {
    if (evidence.verified !== true ||
        typeof evidence.workId !== "string" || !evidence.workId ||
        typeof evidence.editionId !== "string" || !evidence.editionId ||
        typeof evidence.resourceId !== "string" || !evidence.resourceId ||
        typeof evidence.locator !== "string" || !evidence.locator) {
      return { status: "deny_unverified", reason: "evidence_provenance_incomplete" };
    }
  }

  return { status: "links_valid", claimCount: claims.length, evidenceCount: evidences.length };
}
