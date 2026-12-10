'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const hasOnlyDataProperties = (value, allowed) => {
  const keys = Reflect.ownKeys(value);
  return keys.every(key => typeof key === 'string' && allowed.includes(key) &&
    Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(value, key) || {}, 'value'));
};
const isDenseArray = value => {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => key !== 'length' && (!/^(0|[1-9]\\d*)$/.test(String(key)) ||
      !Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(value, key) || {}, 'value')))) return false;
  return keys.length === value.length + 1 &&
    Array.from({ length: value.length }, (_, i) => hasOwn(value, String(i))).every(Boolean);
};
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
 * Deterministic citation-membership gate, not a semantic entailment checker.
 * The authorization set must already be restricted to the active reader session.
 */
function validateClaimProvenance(response, authorizedEvidenceIds) {
  if (!isRecord(response)) return decision(false, 'INVALID_INPUT');
  if (!hasOnlyDataProperties(response, ['answer', 'claims']) ||
      !hasOwn(response, 'answer') || !hasOwn(response, 'claims')) {
    return decision(false, 'INVALID_RESPONSE_SHAPE');
  }
  if (typeof response.answer !== 'string' || !response.answer.trim() ||
      response.answer.length > 20000 || !isDenseArray(response.claims) ||
      response.claims.length === 0 || response.claims.length > 100) {
    return decision(false, 'INVALID_RESPONSE_CONTENT');
  }
  if (!isDenseArray(authorizedEvidenceIds) || authorizedEvidenceIds.length > 1000 ||
      authorizedEvidenceIds.some(id => typeof id !== 'string' || !id.trim()) ||
      new Set(authorizedEvidenceIds).size !== authorizedEvidenceIds.length) {
    return decision(false, 'INVALID_AUTHORIZATION_SET');
  }

  const allowed = new Set(authorizedEvidenceIds);
  const seenClaims = new Set();
  const normalized = [];
  for (const claim of response.claims) {
    if (!isRecord(claim) ||
        !hasOnlyDataProperties(claim, ['id', 'text', 'evidenceIds']) ||
        !hasOwn(claim, 'id') || !hasOwn(claim, 'text') || !hasOwn(claim, 'evidenceIds')) {
      return decision(false, 'INVALID_CLAIM_SHAPE');
    }
    const { id, text, evidenceIds } = claim;
    if (typeof id !== 'string' || !id.trim() || seenClaims.has(id) ||
        typeof text !== 'string' || !text.trim() || text.length > 5000 ||
        !isDenseArray(evidenceIds) || evidenceIds.length === 0 || evidenceIds.length > 20) {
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
