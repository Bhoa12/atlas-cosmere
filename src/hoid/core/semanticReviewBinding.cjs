'use strict';

const { createHash } = require('node:crypto');

const isRecord = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0;

function canonicalize(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || seen.has(value)) throw new TypeError('non_canonical_value');
  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map(item => canonicalize(item, seen));
  } else {
    if (!isRecord(value)) throw new TypeError('non_plain_object');
    result = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) throw new TypeError('undefined_value');
      result[key] = canonicalize(value[key], seen);
    }
  }
  seen.delete(value);
  return result;
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(canonicalize(value)), 'utf8').digest('hex');
}

function validateScope(scope) {
  if (!isRecord(scope)) return false;
  return ['workId', 'editionId', 'manifestRevision', 'progressRevision', 'lastCompletedChapterId']
    .every(key => nonEmpty(scope[key]));
}

function normalizeEvidenceIds(ids) {
  if (!Array.isArray(ids) || ids.some(id => !nonEmpty(id))) return null;
  const unique = [...new Set(ids)];
  if (unique.length !== ids.length) return null;
  return unique.sort();
}

/**
 * Creates stable fingerprints for the exact claims and reading authorization
 * that a semantic spoiler reviewer must assess. This does not authenticate
 * the reviewer; production must verify reviewer identity separately.
 */
function createReviewChallenge(input) {
  if (!isRecord(input) || !Array.isArray(input.claims) || input.claims.length === 0 ||
      !validateScope(input.scope)) {
    throw new TypeError('invalid_review_challenge');
  }
  const evidenceIds = normalizeEvidenceIds(input.authorizedEvidenceIds);
  if (!evidenceIds) throw new TypeError('invalid_authorized_evidence_ids');
  const claimIds = input.claims.map(claim => claim && claim.id);
  if (claimIds.some(id => !nonEmpty(id)) || new Set(claimIds).size !== claimIds.length) {
    throw new TypeError('invalid_claim_ids');
  }
  const claimsDigest = digest(input.claims);
  const scopeDigest = digest({ scope: input.scope, authorizedEvidenceIds: evidenceIds });
  return Object.freeze({
    claimsDigest,
    scopeDigest,
    claimIds: Object.freeze([...claimIds].sort()),
    authorizedEvidenceIds: Object.freeze(evidenceIds)
  });
}

/** Rejects stale, substituted, partial, or differently scoped review receipts. */
function verifyReviewReceipt(input) {
  if (!isRecord(input) || !isRecord(input.receipt)) {
    return Object.freeze({ allowed: false, reason: 'invalid_receipt' });
  }
  let challenge;
  try {
    challenge = createReviewChallenge(input);
  } catch {
    return Object.freeze({ allowed: false, reason: 'invalid_review_challenge' });
  }
  const receipt = input.receipt;
  if (receipt.status !== 'pass') {
    return Object.freeze({ allowed: false, reason: 'review_not_passed' });
  }
  if (receipt.claimsDigest !== challenge.claimsDigest ||
      receipt.scopeDigest !== challenge.scopeDigest) {
    return Object.freeze({ allowed: false, reason: 'review_binding_mismatch' });
  }
  if (!Array.isArray(receipt.reviewedClaimIds)) {
    return Object.freeze({ allowed: false, reason: 'invalid_review_coverage' });
  }
  const reviewed = receipt.reviewedClaimIds;
  if (reviewed.some(id => !nonEmpty(id)) || new Set(reviewed).size !== reviewed.length ||
      reviewed.length !== challenge.claimIds.length ||
      [...reviewed].sort().some((id, index) => id !== challenge.claimIds[index])) {
    return Object.freeze({ allowed: false, reason: 'incomplete_review_coverage' });
  }
  return Object.freeze({
    allowed: true,
    reason: 'review_bound_to_current_claims_and_progress',
    claimsDigest: challenge.claimsDigest,
    scopeDigest: challenge.scopeDigest
  });
}

module.exports = { createReviewChallenge, verifyReviewReceipt };
