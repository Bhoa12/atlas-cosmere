'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' &&
  !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const reject = code => Object.freeze({ status: 'abstain', code, claims: Object.freeze([]) });

/**
 * Bind model claims to the exact evidence IDs in a previously validated
 * retrieval receipt. Inputs must already be bounded JSON snapshots.
 * This checks citation membership, not entailment or semantic spoiler safety.
 */
function validateClaimsAgainstReceipt({ response, receiptResult } = {}) {
  if (!isRecord(response) || !isRecord(receiptResult)) return reject('INVALID_INPUT');
  if (receiptResult.status !== 'ok' || !isRecord(receiptResult.receipt)) {
    return reject('MISSING_AUTHORIZATION_RECEIPT');
  }

  const receipt = receiptResult.receipt;
  if (!Array.isArray(receipt.evidence) || receipt.evidence.length === 0) {
    return reject('EMPTY_AUTHORIZATION_RECEIPT');
  }
  const allowed = new Set();
  for (const item of receipt.evidence) {
    if (!isRecord(item) || typeof item.evidenceId !== 'string' || !item.evidenceId ||
        allowed.has(item.evidenceId)) return reject('INVALID_AUTHORIZATION_RECEIPT');
    allowed.add(item.evidenceId);
  }

  if (!hasOwn(response, 'answer') || !hasOwn(response, 'claims') ||
      Object.keys(response).some(key => !['answer', 'claims'].includes(key)) ||
      typeof response.answer !== 'string' || !response.answer.trim() ||
      !Array.isArray(response.claims) || response.claims.length === 0 ||
      response.claims.length > 100) return reject('INVALID_RESPONSE');

  const claimIds = new Set();
  const claims = [];
  for (const claim of response.claims) {
    if (!isRecord(claim) || Object.keys(claim).some(key =>
        !['id', 'text', 'evidenceIds'].includes(key)) ||
        typeof claim.id !== 'string' || !claim.id.trim() || claimIds.has(claim.id) ||
        typeof claim.text !== 'string' || !claim.text.trim() ||
        !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0 ||
        claim.evidenceIds.length > 20) return reject('INVALID_CLAIM');

    const refs = new Set();
    for (const id of claim.evidenceIds) {
      if (typeof id !== 'string' || !allowed.has(id) || refs.has(id)) {
        return reject('UNAUTHORIZED_CLAIM_EVIDENCE');
      }
      refs.add(id);
    }
    claimIds.add(claim.id);
    claims.push(Object.freeze({ id: claim.id, text: claim.text,
      evidenceIds: Object.freeze([...refs]) }));
  }

  return Object.freeze({ status: 'ok', code: 'CLAIMS_BOUND_TO_RECEIPT',
    answer: response.answer, claims: Object.freeze(claims) });
}

module.exports = { validateClaimsAgainstReceipt };
