'use strict';

const { createHash } = require('node:crypto');

const REVIEW_KEYS = ['schemaVersion', 'reviewerId', 'reviewerVersion', 'decisionId', 'payloadDigest', 'claimReviews'];
const CLAIM_REVIEW_KEYS = ['claimId', 'support', 'spoilerRisk', 'evidenceIds'];
const SUPPORT = new Set(['supported', 'unsupported', 'uncertain']);
const SPOILER_RISK = new Set(['none', 'direct', 'indirect', 'cross-work', 'unknown']);

function exactRecord(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(label + ' must be a record');
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new TypeError(label + ' must be a plain record');
  const own = Reflect.ownKeys(value);
  if (own.length !== keys.length || own.some(k => typeof k !== 'string' || !keys.includes(k))) {
    throw new TypeError(label + ' has missing, unknown or symbolic fields');
  }
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' contains an accessor field');
    }
  }
  return value;
}

function text(value, label, max = 160) {
  if (typeof value !== 'string' || value.length < 1 || value.length > max || value.trim() !== value ||
      /[\u0000-\u001f\u007f-\u009f]/u.test(value)) throw new TypeError(label + ' is invalid');
  return value;
}

function denseValues(value, label, max = 100) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      value.length < 1 || value.length > max) throw new TypeError(label + ' must be a bounded dense array');
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes('length')) throw new TypeError(label + ' must be dense');
  const result = [];
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) throw new TypeError(label + ' must contain data values only');
    result.push(d.value);
  }
  return result;
}

function denseStrings(value, label, max = 50) {
  const result = denseValues(value, label, max).map((item, i) => text(item, label + '[' + i + ']'));
  if (new Set(result).size !== result.length) throw new TypeError(label + ' contains duplicates');
  return Object.freeze(result);
}

function normalizeClaims(claims) {
  const items = denseValues(claims, 'claims', 100);
  const seen = new Set();
  return items.map((claim, i) => {
    exactRecord(claim, ['id', 'evidenceIds'], 'claim[' + i + ']');
    const id = text(claim.id, 'claim id');
    if (seen.has(id)) throw new TypeError('duplicate claim id');
    seen.add(id);
    return Object.freeze({ id, evidenceIds: denseStrings(claim.evidenceIds, 'claim evidenceIds', 20) });
  });
}

function createReviewPayloadDigest(claims) {
  const normalized = normalizeClaims(claims);
  const canonical = JSON.stringify(normalized.map(claim => [claim.id, claim.evidenceIds]));
  return createHash('sha256').update('hoid-semantic-review-v1\0' + canonical, 'utf8').digest('hex');
}

function validateSemanticReview({ claims, review }) {
  const normalizedClaims = normalizeClaims(claims);
  const claimMap = new Map(normalizedClaims.map(claim => [claim.id, new Set(claim.evidenceIds)]));
  const expectedDigest = createReviewPayloadDigest(claims);

  const r = exactRecord(review, REVIEW_KEYS, 'semantic review');
  if (r.schemaVersion !== 1) throw new TypeError('unsupported semantic review schema');
  const reviewerId = text(r.reviewerId, 'reviewerId');
  const reviewerVersion = text(r.reviewerVersion, 'reviewerVersion');
  const decisionId = text(r.decisionId, 'decisionId');
  const payloadDigest = text(r.payloadDigest, 'payloadDigest', 64);
  if (!/^[a-f0-9]{64}$/u.test(payloadDigest) || payloadDigest !== expectedDigest) {
    throw new Error('semantic review payload digest mismatch');
  }

  const reviewItems = denseValues(r.claimReviews, 'claimReviews', 100);
  if (reviewItems.length !== claimMap.size) throw new Error('review must contain exactly one result per claim');
  const seen = new Set();
  for (let i = 0; i < reviewItems.length; i++) {
    const item = exactRecord(reviewItems[i], CLAIM_REVIEW_KEYS, 'claimReview[' + i + ']');
    const claimId = text(item.claimId, 'review claimId');
    const allowedEvidence = claimMap.get(claimId);
    if (!allowedEvidence || seen.has(claimId)) throw new Error('review contains unknown or duplicate claim');
    seen.add(claimId);
    if (!SUPPORT.has(item.support) || !SPOILER_RISK.has(item.spoilerRisk)) throw new TypeError('review contains an unknown classification');
    const reviewedEvidence = denseStrings(item.evidenceIds, 'review evidenceIds', 20);
    if (reviewedEvidence.some(id => !allowedEvidence.has(id))) throw new Error('review cites evidence not attached to the claim');
    if (reviewedEvidence.length !== allowedEvidence.size) throw new Error('review did not inspect the complete claim evidence set');
    if (item.support !== 'supported' || item.spoilerRisk !== 'none') throw new Error('semantic review rejected claim: ' + claimId);
  }
  if (seen.size !== claimMap.size) throw new Error('semantic review omitted a claim');
  return Object.freeze({
    status: 'approved', schemaVersion: 1, reviewerId, reviewerVersion, decisionId, payloadDigest,
    approvedClaimIds: Object.freeze(Array.from(seen))
  });
}

module.exports = { createReviewPayloadDigest, validateSemanticReview };
