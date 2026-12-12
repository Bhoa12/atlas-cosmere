'use strict';

/**
 * Provider-neutral publication gate.
 * The model/provider is untrusted: only independently verified claims may pass.
 * This module deliberately returns no partial answer when any claim is unsafe.
 */
function createEvidenceGatedAnswer({ authorizeDependency, verifyClaimEvidence }) {
  if (typeof authorizeDependency !== 'function' || typeof verifyClaimEvidence !== 'function') {
    throw new TypeError('authorizeDependency and verifyClaimEvidence are required');
  }

  return async function gate(candidate, context) {
    const deny = (code) => Object.freeze({ allowed: false, code, answer: null });
    if (!candidate || typeof candidate.answer !== 'string' || !candidate.answer.trim()) return deny('EMPTY_ANSWER');
    if (!Array.isArray(candidate.claims) || candidate.claims.length === 0) return deny('NO_AUDITABLE_CLAIMS');
    if (!context || !context.readerId || !Number.isSafeInteger(context.progressRevision)) return deny('INVALID_READER_CONTEXT');

    // Snapshot freshness is checked both before evaluation and immediately before publication.
    if (context.isCurrent && !(await context.isCurrent(context.progressRevision))) return deny('STALE_PROGRESS');
    for (const claim of candidate.claims) {
      if (!claim || typeof claim.id !== 'string' || !Array.isArray(claim.dependencies) || claim.dependencies.length === 0) {
        return deny('CLAIM_WITHOUT_DEPENDENCIES');
      }
      if (!Array.isArray(claim.evidence) || claim.evidence.length === 0) return deny('CLAIM_WITHOUT_EVIDENCE');

      for (const dependency of claim.dependencies) {
        let authorized = false;
        try { authorized = await authorizeDependency(dependency, context); } catch { return deny('AUTHORIZATION_ERROR'); }
        if (authorized !== true) return deny('PROGRESS_NOT_AUTHORIZED');
      }
      let supported = false;
      try { supported = await verifyClaimEvidence(claim); } catch { return deny('EVIDENCE_VERIFICATION_ERROR'); }
      if (supported !== true) return deny('UNSUPPORTED_CLAIM');
    }

    if (context.isCurrent && !(await context.isCurrent(context.progressRevision))) return deny('STALE_PROGRESS');
    return Object.freeze({ allowed: true, code: 'AUTHORIZED', answer: candidate.answer });
  };
}

module.exports = { createEvidenceGatedAnswer };
