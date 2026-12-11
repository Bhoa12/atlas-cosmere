'use strict';

const { filterAuthorizedEvidence } = require('./readingPolicy.cjs');
const { evaluateSpoilerGate } = require('./spoilerGate.cjs');
const { verifyReviewReceipt } = require('./semanticReviewBinding.cjs');
const { snapshotJson } = require('./snapshotJson.cjs');

const deny = reason => Object.freeze({ allowed: false, reason });

/**
 * Deterministic composition boundary. All caller-owned input is snapshotted
 * before any policy consumes it. Reviewer authentication and atomic release
 * remain separate host responsibilities.
 */
function evaluateAnswerSafety(untrustedInput) {
  let input;
  try {
    input = snapshotJson(untrustedInput);
    if (!input || Array.isArray(input) || !input.progress ||
        !Array.isArray(input.evidence) || !Array.isArray(input.claims) ||
        !Array.isArray(input.authorizedEvidenceIds) ||
        !input.reviewReceipt || Array.isArray(input.reviewReceipt)) {
      return deny('invalid_pipeline_input');
    }

    const filtered = filterAuthorizedEvidence({
      evidence: input.evidence,
      activeProgress: input.progress,
      grants: input.grants || []
    });
    if (filtered.rejected.length > 0) return deny('retrieval_contained_unauthorized_evidence');

    const evidenceIds = filtered.allowed.map(item => item.evidenceId).sort();
    const suppliedIds = [...input.authorizedEvidenceIds].sort();
    if (suppliedIds.some(id => typeof id !== 'string' || !id) ||
        new Set(suppliedIds).size !== suppliedIds.length ||
        suppliedIds.length !== evidenceIds.length ||
        suppliedIds.some((id, index) => id !== evidenceIds[index])) {
      return deny('authorized_evidence_set_mismatch');
    }

    const scope = {
      workId: input.progress.workId,
      editionId: input.progress.editionId,
      manifestRevision: input.progress.manifestRevision,
      progressRevision: String(input.progress.progressRevision),
      lastCompletedChapterId: String(input.progress.completedOrdinal)
    };
    const receipt = verifyReviewReceipt({
      claims: input.claims,
      scope,
      authorizedEvidenceIds: evidenceIds,
      receipt: input.reviewReceipt
    });
    if (!receipt.allowed) return deny('semantic_review_receipt_rejected:' + receipt.reason);

    const gate = evaluateSpoilerGate({
      claims: input.claims,
      authorizedEvidenceIds: evidenceIds,
      semanticReview: {
        status: input.reviewReceipt.status,
        reviewedClaimIds: input.reviewReceipt.reviewedClaimIds
      }
    });
    if (!gate.allowed) return deny('spoiler_gate_rejected:' + gate.reason);

    return Object.freeze({
      allowed: true,
      reason: 'answer_safety_checks_passed',
      claimCount: gate.claimCount,
      evidenceCount: gate.evidenceCount,
      claimsDigest: receipt.claimsDigest,
      scopeDigest: receipt.scopeDigest
    });
  } catch {
    // Includes proxies, getters, malformed dependency output and unexpected
    // dependency exceptions. Never let hostile input escape the safety gate.
    return deny('safety_evaluation_failed_closed');
  }
}

module.exports = { evaluateAnswerSafety };
