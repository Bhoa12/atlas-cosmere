'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const freezeDeep = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const key of Reflect.ownKeys(value)) freezeDeep(value[key]);
    Object.freeze(value);
  }
  return value;
};
const decision = (accepted, code, claims = []) =>
  freezeDeep({ accepted, code, claims });

/**
 * Deterministic provenance gate. This verifies citation membership and shape,
 * not whether cited evidence semantically entails a claim.
 *
 * response: { answer: string, claims: [{ id, text, evidenceIds: string[] }] }
 * authorizedEvidenceIds: IDs already approved by the upstream spoiler policy.
 */
function validateClaimProvenance(response, authorizedEvidenceIds) {
  if (!isRecord(response) || !isRecord(authorizedEvidenceIds) && !Array.isArray(authorizedEvidenceIds)) {
    return decision(false, 'INVALID_INPUT');
  }
  if (Reflect.ownKeys(response).some(k => typeof k !== 'string' || !['answer', 'claims'].includes(k)) ||
      !hasOwn(response, 'answer') || !hasOwn(response, 'claims')) {
    return decision(false, 'INVALID_RESPONSE_SHAPE');
  }
  if (typeof response.answer !== 'string' || response.answer.trim().length === 0 ||
      response.answer.length > 20000 || !Array.isArray(response.claims) ||
      response.claims.length === 0 || response.claims.length > 100) {
    return decision(false, 'INVALID_RESPONSE_CONTENT');
  }
  if (!Array.isArray(authorizedEvidenceIds) || authorizedEvidenceIds.length > 1000 ||
      authorizedEvidenceIds.some(id => typeof id !== 'string' || !id.trim()) ||
      new Set(authorizedEvidenceIds).size !== authorizedEvidenceIds.length) {
    return decision(false, 'INVALID_AUTHORIZATION_SET');
  }

  const allowed = new Set(authorizedEvidenceIds);
  const seenClaims = new Set();
  const normalized = [];
  for (const claim of response.claims) {
    if (!isRecord(claim) ||
        Reflect.ownKeys(claim).some(k => typeof k !== 'string' || !['id', 'text', 'evidenceIds'].includes(k)) ||
        !hasOwn(claim, 'id') || !hasOwn(claim, 'text') || !hasOwn(claim, 'evidenceIds')) {
      return decision(false, 'INVALID_CLAIM_SHAPE');
    }
    const { id, text, evidenceIds } = claim;
    if (typeof id !== 'string' || !id.trim() || seenClaims.has(id) ||
        typeof text !== 'string' || !text.trim() || text.length > 5000 ||
        !Array.isArray(evidenceIds) || evidenceIds.length === 0 || evidenceIds.length > 20) {
      return decision(false, 'INVALID_CLAIM_CONTENT');
    }
    if (evidenceIds.some(ref => typeof ref !== 'string' || !allowed.has(ref)) ||
        new Set(evidenceIds).size !== evidenceIds.length) {
      return decision(false, 'UNAUTHORIZED_OR_DUPLICATE_EVIDENCE');
    }
    seenClaims.add(id);
    normalized.push({ id, text, evidenceIds: [...evidenceIds] });
  }
  return decision(true, 'PROVENANCE_VALID', normalized);
}

module.exports = { validateClaimProvenance };
