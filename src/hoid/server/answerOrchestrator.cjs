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

      const allowed = new Set(authorization.evidenceIds);
      if (evidence.some(item => !item || typeof item.id !== 'string' || !allowed.has(item.id))) {
        return abstain('evidence_not_authorized');
      }

      const draft = await ports.generate({
        question, workId, editionId, evidence,
        progress: { completedUnit: initial.completedUnit }
      });
      if (!draft || typeof draft.text !== 'string' || !Array.isArray(draft.claims)) {
        return abstain('generation_invalid');
      }

      const claims = await ports.validateClaims({ claims: draft.claims, authorization, evidence });
      if (!claims || claims.valid !== true) return abstain('claims_unverified');

      const spoilers = await ports.assessSpoilers({
        text: draft.text, claims: draft.claims, progress: initial, evidence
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
        claims: draft.claims, evidenceIds: authorization.evidenceIds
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
