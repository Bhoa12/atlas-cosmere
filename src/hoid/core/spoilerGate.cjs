'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}

/**
 * Fail-closed publication gate. This is a deterministic contract boundary,
 * not a semantic spoiler detector: semantic review must be supplied by an
 * independently configured reviewer and must cover every claim.
 */
function evaluateSpoilerGate(input) {
  if (!isRecord(input)) return deny('invalid_input');
  const { claims, authorizedEvidenceIds, semanticReview } = input;
  if (!Array.isArray(claims) || claims.length === 0 ||
      !Array.isArray(authorizedEvidenceIds) ||
      !isRecord(semanticReview)) return deny('incomplete_review_input');

  const authorized = new Set();
  for (const id of authorizedEvidenceIds) {
    if (typeof id !== 'string' || id.length === 0 || authorized.has(id)) {
      return deny('invalid_authorized_evidence');
    }
    authorized.add(id);
  }

  const claimIds = new Set();
  for (const claim of claims) {
    if (!isRecord(claim) || typeof claim.id !== 'string' || !claim.id ||
        claimIds.has(claim.id) || !Array.isArray(claim.evidenceIds) ||
        claim.evidenceIds.length === 0) return deny('invalid_claim');
    claimIds.add(claim.id);
    const seen = new Set();
    for (const evidenceId of claim.evidenceIds) {
      if (typeof evidenceId !== 'string' || seen.has(evidenceId) ||
          !authorized.has(evidenceId)) return deny('unauthorized_claim_evidence');
      seen.add(evidenceId);
    }
  }

  if (semanticReview.status !== 'pass' ||
      !Array.isArray(semanticReview.reviewedClaimIds)) {
    return deny('semantic_review_not_passed');
  }
  const reviewed = new Set();
  for (const id of semanticReview.reviewedClaimIds) {
    if (typeof id !== 'string' || reviewed.has(id)) {
      return deny('invalid_semantic_review_coverage');
    }
    reviewed.add(id);
  }
  if (reviewed.size !== claimIds.size ||
      [...claimIds].some(id => !reviewed.has(id))) {
    return deny('incomplete_semantic_review_coverage');
  }

  return Object.freeze({
    allowed: true,
    reason: 'all_claims_grounded_and_reviewed',
    claimCount: claims.length,
    evidenceCount: authorized.size
  });
}

module.exports = { evaluateSpoilerGate };
