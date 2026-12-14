'use strict';

/**
 * Provider-neutral answer orchestration.
 * All ports are injected; this module owns ordering and fail-closed policy.
 */
const REQUIRED = [
  'readProgress', 'retrieveEvidence', 'authorizeEvidence',
  'generate', 'validateClaims', 'assessSpoilers',
  'publishAtomically'
];

function createAnswerOrchestrator(ports) {
  if (!ports || typeof ports !== 'object') throw new TypeError('ports are required');
  for (const name of REQUIRED) {
    if (typeof ports[name] !== 'function') throw new TypeError(`port ${name} is required`);
  }

  return async function answer({ readerId, question, workId, editionId }) {
    if (![readerId, question, workId, editionId].every(v => typeof v === 'string' && v.trim())) {
      return { status: 'abstained', reason: 'invalid_request' };
    }

    try {
      const initial = await ports.readProgress({ readerId, workId, editionId });
      if (!validProgress(initial, readerId, workId, editionId)) return abstain('progress_unavailable');

      const evidence = await ports.retrieveEvidence({
        workId, editionId, throughUnit: initial.completedUnit,
        manifestHash: initial.manifestHash, question
      });
      if (!Array.isArray(evidence) || evidence.length === 0) return abstain('evidence_unavailable');

      const authorization = await ports.authorizeEvidence({ readerId, progress: initial, evidence });
      if (!authorization || authorization.allowed !== true ||
          !Array.isArray(authorization.evidenceIds) ||
          authorization.evidenceIds.length !== evidence.length) return abstain('evidence_not_authorized');

      const evidenceIds = evidence.map(item => item && item.id);
      const authorizedIds = authorization.evidenceIds;
      if (evidenceIds.some(id => typeof id !== 'string' || !id.trim()) ||
          authorizedIds.some(id => typeof id !== 'string' || !id.trim()) ||
          new Set(evidenceIds).size !== evidenceIds.length ||
          new Set(authorizedIds).size !== authorizedIds.length ||
          evidenceIds.length !== authorizedIds.length ||
          evidenceIds.some(id => !authorizedIds.includes(id)) ||
          authorizedIds.some(id => !evidenceIds.includes(id))) {
        return abstain('evidence_not_authorized');
      }

      const draft = await ports.generate({
        question, workId, editionId, evidence,
        progress: { completedUnit: initial.completedUnit }
      });
      if (!draft || typeof draft.text !== 'string' || !Array.isArray(draft.claims)) {
        return abstain('generation_invalid');
      }

      const claimValidation = await ports.validateClaims({ claims: draft.claims, authorization, evidence });
      if (!claimValidation || claimValidation.valid !== true ||
          !Array.isArray(claimValidation.validatedClaims) ||
          claimValidation.validatedClaims.length !== draft.claims.length ||
          claimValidation.validatedClaims.some(claim => !claim || typeof claim !== 'object')) {
        return abstain('claims_unverified');
      }
      // Only the validator's canonicalized claim records may cross the spoiler
      // and publication boundaries; never reuse the provider's raw claim array.
      const validatedClaims = claimValidation.validatedClaims.map(claim => Object.freeze({ ...claim }));
      Object.freeze(validatedClaims);

      const spoilers = await ports.assessSpoilers({
        text: draft.text, claims: validatedClaims, progress: initial, evidence
      });
      if (!spoilers || spoilers.safe !== true) return abstain('spoiler_risk');

      // Re-read immediately before publication; any revision change invalidates the draft.
      const latest = await ports.readProgress({ readerId, workId, editionId });
      if (!validProgress(latest, readerId, workId, editionId) ||
          latest.revision !== initial.revision ||
          latest.manifestHash !== initial.manifestHash ||
          latest.completedUnit !== initial.completedUnit) {
        return abstain('progress_changed');
      }

      const publication = await ports.publishAtomically({
        readerId, workId, editionId, expectedRevision: initial.revision,
        manifestHash: initial.manifestHash, text: draft.text,
        claims: validatedClaims, evidenceIds: [...authorization.evidenceIds]
      });
      if (!publication || publication.status !== 'published' ||
          typeof publication.responseId !== 'string' || !publication.responseId) {
        return abstain('publication_rejected');
      }
      return { status: 'published', responseId: publication.responseId, text: draft.text };
    } catch {
      return abstain('dependency_failure');
    }
  };
}

function validProgress(value, readerId, workId, editionId) {
  return !!value && value.readerId === readerId && value.workId === workId &&
    value.editionId === editionId && Number.isSafeInteger(value.completedUnit) &&
    value.completedUnit >= 0 && Number.isSafeInteger(value.revision) &&
    value.revision >= 0 && typeof value.manifestHash === 'string' &&
    value.manifestHash.length > 0;
}
function abstain(reason) { return { status: 'abstained', reason }; }

module.exports = { createAnswerOrchestrator };
