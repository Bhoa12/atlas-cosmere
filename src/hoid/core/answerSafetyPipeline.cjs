'use strict';

const { filterAuthorizedEvidence } = require('./readingPolicy.cjs');
const { evaluateSpoilerGate } = require('./spoilerGate.cjs');
const { verifyReviewReceipt } = require('./semanticReviewBinding.cjs');

const isRecord = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const deny = reason => Object.freeze({ allowed: false, reason });

/**
 * Composes the independently maintained reading policy, semantic-review
 * binding, and fail-closed spoiler gate. No model/provider is invoked here.
 *
 * The caller must pass the exact claim objects that will be rendered and the
 * exact progress snapshot used to authorize retrieval. The receipt is not an
 * authentication mechanism; reviewer provenance must be verified upstream.
 */
function evaluateAnswerSafety(input) {
  if (!isRecord(input) || !isRecord(input.progress) ||
      !Array.isArray(input.evidence) || !Array.isArray(input.claims) ||
      !Array.isArray(input.authorizedEvidenceIds) ||
      !isRecord(input.reviewReceipt)) return deny('invalid_pipeline_input');

  let filtered;
  try {
    filtered = filterAuthorizedEvidence({
      evidence: input.evidence,
      activeProgress: input.progress,
      grants: input.grants || []
    });
  } catch {
    return deny('invalid_reading_scope');
  }

  // Reject the whole answer if retrieval included even one out-of-scope item.
  if (filtered.rejected.length > 0) return deny('retrieval_contained_unauthorized_evidence');

  const evidenceIds = filtered.allowed.map(item => item.evidenceId).sort();
  const suppliedIds = [...input.authorizedEvidenceIds].sort();
  if (new Set(suppliedIds).size !== suppliedIds.length ||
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
}

module.exports = { evaluateAnswerSafety };
