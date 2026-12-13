'use strict';

/**
 * Conservative, provider-neutral gate for semantic spoiler assessments.
 * This module does not infer narrative truth. A trusted assessor must attach
 * source-backed scope and risk metadata to every claim. Unknown is a denial.
 */
const MAX_CLAIMS = 80;
const MAX_EVIDENCE = 24;
const MAX_CHAPTER = 100000;

function plainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 160;
}
function validChapter(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_CHAPTER;
}
function snapshot(value, depth = 0, seen = new WeakSet()) {
  if (depth > 8) throw new Error('STRUCTURE_TOO_DEEP');
  if (value === null || ['string','boolean'].includes(typeof value)) return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('NON_FINITE_NUMBER');
    return value;
  }
  if (typeof value !== 'object' || seen.has(value)) throw new Error('INVALID_STRUCTURE');
  seen.add(value);
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length) throw new Error('SPARSE_ARRAY');
    const out = value.map(v => snapshot(v, depth + 1, seen));
    seen.delete(value);
    return Object.freeze(out);
  }
  if (!plainObject(value)) throw new Error('NON_PLAIN_OBJECT');
  const out = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') throw new Error('SYMBOL_KEY');
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) throw new Error('ACCESSOR_PROPERTY');
    out[key] = snapshot(d.value, depth + 1, seen);
  }
  seen.delete(value);
  return Object.freeze(out);
}

function createSemanticSpoilerGate({ assessClaim, verifyEvidence, readProgress }) {
  if (typeof assessClaim !== 'function' || typeof verifyEvidence !== 'function' ||
      typeof readProgress !== 'function') throw new TypeError('MISSING_TRUST_PORT');
  return Object.freeze({
    async evaluate({ readerId, claims, progressRevision }) {
      if (!validId(readerId) || !Array.isArray(claims) ||
          claims.length === 0 || claims.length > MAX_CLAIMS ||
          !Number.isSafeInteger(progressRevision) || progressRevision < 0) {
        return Object.freeze({ allowed: false, code: 'INVALID_REQUEST' });
      }
      let frozenClaims;
      try { frozenClaims = snapshot(claims); }
      catch { return Object.freeze({ allowed: false, code: 'INVALID_CLAIMS' }); }

      const progress = await readProgress(readerId);
      if (!plainObject(progress) || progress.readerId !== readerId ||
          progress.revision !== progressRevision || !plainObject(progress.byWork)) {
        return Object.freeze({ allowed: false, code: 'PROGRESS_MISMATCH' });
      }

      const assessments = [];
      for (const claim of frozenClaims) {
        if (!plainObject(claim) || !validId(claim.id) || !validId(claim.workId) ||
            !validChapter(claim.chapterStart) || !validChapter(claim.chapterEnd) ||
            claim.chapterStart > claim.chapterEnd || !Array.isArray(claim.evidenceIds) ||
            claim.evidenceIds.length === 0 || claim.evidenceIds.length > MAX_EVIDENCE) {
          return Object.freeze({ allowed: false, code: 'INVALID_CLAIM' });
        }
        const scope = progress.byWork[claim.workId];
        if (!plainObject(scope) || !validChapter(scope.completedThroughChapter) ||
            claim.chapterEnd > scope.completedThroughChapter) {
          return Object.freeze({ allowed: false, code: 'UNAUTHORIZED_SCOPE' });
        }
        const assessment = await assessClaim(claim);
        if (!plainObject(assessment) || assessment.status !== 'supported' ||
            assessment.semanticRisk !== 'none' || assessment.workId !== claim.workId ||
            !validChapter(assessment.chapterStart) || !validChapter(assessment.chapterEnd) ||
            assessment.chapterStart > assessment.chapterEnd ||
            assessment.chapterStart > claim.chapterStart ||
            assessment.chapterEnd < claim.chapterEnd) {
          return Object.freeze({ allowed: false, code: 'SEMANTIC_RISK_OR_UNVERIFIED' });
        }
        for (const evidenceId of claim.evidenceIds) {
          if (!validId(evidenceId) ||
              await verifyEvidence({ evidenceId, readerId, workId: claim.workId,
                chapterStart: claim.chapterStart, chapterEnd: claim.chapterEnd }) !== true) {
            return Object.freeze({ allowed: false, code: 'EVIDENCE_REJECTED' });
          }
        }
        assessments.push(Object.freeze({ claimId: claim.id, workId: claim.workId }));
      }
      const latest = await readProgress(readerId);
      if (!plainObject(latest) || latest.revision !== progressRevision ||
          latest.readerId !== readerId) {
        return Object.freeze({ allowed: false, code: 'PROGRESS_CHANGED' });
      }
      return Object.freeze({ allowed: true, assessments: Object.freeze(assessments) });
    }
  });
}

module.exports = { createSemanticSpoilerGate };
