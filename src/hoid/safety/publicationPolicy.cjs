'use strict';
function uniqueStrings(values) {
  return Array.isArray(values) && values.every(v => typeof v === 'string' && v.trim()) &&
    new Set(values).size === values.length;
}
function sameSet(a, b) { return a.length === b.length && a.every(v => b.includes(v)); }
function evaluatePublication(input) {
  const deny = reason => Object.freeze({ allowed: false, reason });
  if (!input || typeof input !== 'object') return deny('invalid_input');
  const { expectedRevision, currentRevision, authorizedEvidenceIds, retrievedEvidenceIds, claims, spoilerAssessment } = input;
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
      !Number.isSafeInteger(currentRevision) || currentRevision < 0) return deny('invalid_revision');
  if (expectedRevision !== currentRevision) return deny('stale_progress');
  if (!uniqueStrings(authorizedEvidenceIds) || !authorizedEvidenceIds.length ||
      !uniqueStrings(retrievedEvidenceIds)) return deny('invalid_evidence_set');
  if (!sameSet(authorizedEvidenceIds, retrievedEvidenceIds)) return deny('evidence_scope_mismatch');
  if (!Array.isArray(claims) || !claims.length) return deny('missing_claims');
  const allowed = new Set(authorizedEvidenceIds);
  for (const claim of claims) {
    if (!claim || typeof claim.id !== 'string' || !claim.id.trim() ||
        !uniqueStrings(claim.evidenceIds) || !claim.evidenceIds.length ||
        claim.evidenceIds.some(id => !allowed.has(id))) return deny('unsubstantiated_claim');
  }
  if (!spoilerAssessment || spoilerAssessment.status !== 'safe' ||
      spoilerAssessment.progressRevision !== expectedRevision) return deny('spoiler_assessment_not_current_and_safe');
  return Object.freeze({
    allowed: true, expectedRevision,
    authorizedEvidenceIds: Object.freeze([...authorizedEvidenceIds]),
    claimIds: Object.freeze(claims.map(c => c.id))
  });
}
module.exports = { evaluatePublication };
