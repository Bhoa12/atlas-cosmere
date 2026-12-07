/**
 * Enforce per-work claim/evidence scope after evidence authorization.
 * Structural scope matching is not semantic entailment or spoiler authorization.
 */
export function validateClaimWorkScope(bundle) {
  try {
    if (!bundle || typeof bundle !== "object" || Array.isArray(bundle) ||
        !Array.isArray(bundle.claims) || bundle.claims.length === 0 ||
        !Array.isArray(bundle.evidence) || bundle.evidence.length === 0) {
      return { ok: false, code: "invalid_scope_bundle" };
    }

    const evidenceById = new Map();
    for (let i = 0; i < bundle.evidence.length; i += 1) {
      if (!Object.hasOwn(bundle.evidence, i)) return { ok: false, code: "sparse_evidence" };
      const item = bundle.evidence[i];
      if (!item || typeof item.id !== "string" || item.id.length === 0 ||
          typeof item.workId !== "string" || item.workId.length === 0) {
        return { ok: false, code: "invalid_evidence_scope" };
      }
      if (evidenceById.has(item.id)) return { ok: false, code: "duplicate_evidence_id" };
      evidenceById.set(item.id, item.workId);
    }

    const claimIds = new Set();
    const usedEvidence = new Set();
    for (let i = 0; i < bundle.claims.length; i += 1) {
      if (!Object.hasOwn(bundle.claims, i)) return { ok: false, code: "sparse_claims" };
      const claim = bundle.claims[i];
      if (!claim || typeof claim.id !== "string" || claim.id.length === 0 ||
          typeof claim.workId !== "string" || claim.workId.length === 0 ||
          !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
        return { ok: false, code: "invalid_claim_scope" };
      }
      if (claimIds.has(claim.id)) return { ok: false, code: "duplicate_claim_id" };
      claimIds.add(claim.id);

      for (const evidenceId of claim.evidenceIds) {
        if (typeof evidenceId !== "string" || !evidenceById.has(evidenceId)) {
          return { ok: false, code: "unknown_evidence_reference" };
        }
        if (evidenceById.get(evidenceId) !== claim.workId) {
          return { ok: false, code: "cross_work_evidence" };
        }
        usedEvidence.add(evidenceId);
      }
    }
    if (usedEvidence.size !== evidenceById.size) return { ok: false, code: "orphan_evidence" };
    return { ok: true, claimCount: bundle.claims.length, evidenceCount: bundle.evidence.length };
  } catch {
    return { ok: false, code: "inspection_failed" };
  }
}
