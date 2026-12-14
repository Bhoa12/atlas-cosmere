'use strict';

/**
 * Deterministic claim-to-evidence gate.
 * Call only with the authorization result produced by narrativeAuthorization
 * and claims parsed from an untrusted provider response.
 * This validates provenance, not truth or semantic spoiler risk.
 */
function validateClaims({ authorization, claims }) {
  const deny = (reason) => Object.freeze({ allowed: false, reason });
  if (!authorization || authorization.allowed !== true ||
      !Array.isArray(authorization.evidenceIds) || authorization.evidenceIds.length === 0) {
    return deny('MISSING_EVIDENCE_AUTHORIZATION');
  }
  if (!Array.isArray(claims) || claims.length === 0) return deny('MISSING_CLAIMS');

  const authorized = new Set(authorization.evidenceIds);
  if (authorized.size !== authorization.evidenceIds.length ||
      authorization.evidenceIds.some(id => typeof id !== 'string' || !id)) {
    return deny('INVALID_AUTHORIZATION_EVIDENCE_SET');
  }

  const seenClaims = new Set();
  const validated = [];
  for (const claim of claims) {
    if (!claim || typeof claim.claimId !== 'string' || !claim.claimId.trim() ||
        typeof claim.text !== 'string' || !claim.text.trim() ||
        !['factual', 'interpretive', 'recommendation'].includes(claim.kind) ||
        !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
      return deny('INVALID_OR_UNSUPPORTED_CLAIM');
    }
    if (seenClaims.has(claim.claimId)) return deny('DUPLICATE_CLAIM_ID');
    seenClaims.add(claim.claimId);

    const refs = new Set();
    for (const id of claim.evidenceIds) {
      if (typeof id !== 'string' || !id || refs.has(id)) return deny('INVALID_CLAIM_EVIDENCE_REFERENCE');
      if (!authorized.has(id)) return deny('CLAIM_REFERENCES_UNAUTHORIZED_EVIDENCE');
      refs.add(id);
    }
    validated.push(Object.freeze({
      claimId: claim.claimId,
      kind: claim.kind,
      evidenceIds: Object.freeze([...refs])
    }));
  }

  return Object.freeze({ allowed: true, claims: Object.freeze(validated) });
}

module.exports = { validateClaims };
