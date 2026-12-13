'use strict';

/**
 * Claim-level spoiler policy.
 * This module accepts only trusted, already-authorized grants and verified
 * evidence metadata. It never interprets prose or decides whether a fact is true.
 */
const fail = (code) => ({ allowed: false, code, claims: [] });
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const safeId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 160;
const chapter = (v) => Number.isSafeInteger(v) && v >= 0;

function evaluateClaims({ authenticatedReaderId, grants, evidence, claims, maxClaims = 40 } = {}) {
  if (!safeId(authenticatedReaderId) || !Array.isArray(grants) ||
      !Array.isArray(evidence) || !Array.isArray(claims) ||
      !Number.isSafeInteger(maxClaims) || maxClaims < 1 || maxClaims > 200 ||
      claims.length === 0 || claims.length > maxClaims) return fail('INVALID_INPUT');

  const grantByWork = new Map();
  for (const g of grants) {
    if (!isRecord(g) || g.readerId !== authenticatedReaderId || !safeId(g.workId) ||
        !safeId(g.editionId) || !safeId(g.manifestRevision) ||
        !Number.isSafeInteger(g.progressRevision) || g.progressRevision < 1 ||
        !chapter(g.completedThroughChapter) || grantByWork.has(g.workId)) {
      return fail('INVALID_GRANT_SET');
    }
    grantByWork.set(g.workId, g);
  }

  const evidenceById = new Map();
  for (const e of evidence) {
    if (!isRecord(e) || !safeId(e.id) || !safeId(e.workId) ||
        !safeId(e.editionId) || !safeId(e.manifestRevision) ||
        !chapter(e.chapterStart) || !chapter(e.chapterEnd) ||
        e.chapterStart > e.chapterEnd || e.status !== 'verified' ||
        evidenceById.has(e.id)) return fail('INVALID_EVIDENCE_SET');
    evidenceById.set(e.id, e);
  }

  const accepted = [];
  for (const claim of claims) {
    if (!isRecord(claim) || !safeId(claim.id) || !safeId(claim.workId) ||
        !chapter(claim.chapterStart) || !chapter(claim.chapterEnd) ||
        claim.chapterStart > claim.chapterEnd || !Array.isArray(claim.evidenceIds) ||
        claim.evidenceIds.length === 0 || claim.evidenceIds.length > 20) {
      return fail('INVALID_CLAIM');
    }
    const grant = grantByWork.get(claim.workId);
    if (!grant) return fail('WORK_NOT_AUTHORIZED');
    if (claim.chapterEnd > grant.completedThroughChapter) return fail('FUTURE_CHAPTER');
    const seen = new Set();
    for (const id of claim.evidenceIds) {
      if (!safeId(id) || seen.has(id)) return fail('INVALID_CLAIM_EVIDENCE');
      seen.add(id);
      const item = evidenceById.get(id);
      if (!item || item.workId !== claim.workId ||
          item.editionId !== grant.editionId ||
          item.manifestRevision !== grant.manifestRevision ||
          item.chapterStart < 0 || item.chapterEnd > grant.completedThroughChapter ||
          item.chapterStart > claim.chapterEnd || item.chapterEnd < claim.chapterStart) {
        return fail('EVIDENCE_OUT_OF_SCOPE');
      }
    }
    accepted.push(Object.freeze({
      id: claim.id,
      workId: claim.workId,
      chapterStart: claim.chapterStart,
      chapterEnd: claim.chapterEnd,
      evidenceIds: Object.freeze([...seen])
    }));
  }
  return Object.freeze({ allowed: true, code: 'AUTHORIZED', claims: Object.freeze(accepted) });
}

module.exports = { evaluateClaims };
