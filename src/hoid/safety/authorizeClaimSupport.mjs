/**
 * Provider-neutral final factual-support gate.
 * Accepts assessments from a separately trusted entailment verifier; never reads narrative text.
 * Returns claim/evidence identifiers only. Any malformed or unsupported claim rejects the whole answer.
 */
export function authorizeClaimSupport({ assessments, authorizedEvidenceIds }) {
  try {
    if (!Array.isArray(assessments) || assessments.length === 0 ||
        !Array.isArray(authorizedEvidenceIds)) {
      return { status: "abstain", reason: "invalid-input" };
    }
    const allowed = new Set();
    for (const id of authorizedEvidenceIds) {
      if (typeof id !== "string" || id.trim() === "" || allowed.has(id)) {
        return { status: "abstain", reason: "invalid-evidence-set" };
      }
      allowed.add(id);
    }
    const seenClaims = new Set();
    const approved = [];
    for (const item of assessments) {
      if (!item || typeof item.claimId !== "string" || item.claimId.trim() === "" ||
          seenClaims.has(item.claimId) || item.verdict !== "supported" ||
          !Array.isArray(item.evidenceIds) || item.evidenceIds.length === 0) {
        return { status: "reject", reason: "claim-not-supported" };
      }
      seenClaims.add(item.claimId);
      const local = new Set();
      for (const id of item.evidenceIds) {
        if (typeof id !== "string" || !allowed.has(id) || local.has(id)) {
          return { status: "reject", reason: "evidence-not-authorized" };
        }
        local.add(id);
      }
      approved.push({ claimId: item.claimId, evidenceIds: [...local] });
    }
    return { status: "permit", claims: approved };
  } catch {
    return { status: "abstain", reason: "malformed-input" };
  }
}
