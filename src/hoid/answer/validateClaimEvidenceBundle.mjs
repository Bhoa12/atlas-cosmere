/**
 * Validate the structural link between answer claims and already-authorized evidence.
 * This module does not authorize evidence; it only prevents unsupported/orphan claims
 * from entering the publication stage. Upstream authorization must be performed first.
 */
export function validateClaimEvidenceBundle(bundle) {
  try {
    if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) {
      return { ok: false, code: "invalid_bundle" };
    }
    const { claims, evidence, progressRevision } = bundle;
    if (typeof progressRevision !== "string" || progressRevision.length === 0) {
      return { ok: false, code: "missing_progress_revision" };
    }
    if (!Array.isArray(claims) || claims.length === 0 ||
        !Array.isArray(evidence) || evidence.length === 0) {
      return { ok: false, code: "empty_claims_or_evidence" };
    }

    const evidenceById = new Map();
    for (let i = 0; i < evidence.length; i += 1) {
      if (!Object.hasOwn(evidence, i)) return { ok: false, code: "sparse_evidence" };
      const item = evidence[i];
      if (!item || typeof item.id !== "string" || item.id.length === 0 ||
          typeof item.authorizationId !== "string" || item.authorizationId.length === 0 ||
          item.progressRevision !== progressRevision) {
        return { ok: false, code: "invalid_or_stale_evidence" };
      }
      if (evidenceById.has(item.id)) return { ok: false, code: "duplicate_evidence_id" };
      evidenceById.set(item.id, item);
    }

    const claimIds = new Set();
    const referenced = new Set();
    for (let i = 0; i < claims.length; i += 1) {
      if (!Object.hasOwn(claims, i)) return { ok: false, code: "sparse_claims" };
      const claim = claims[i];
      if (!claim || typeof claim.id !== "string" || claim.id.length === 0 ||
          !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
        return { ok: false, code: "claim_without_evidence" };
      }
      if (claimIds.has(claim.id)) return { ok: false, code: "duplicate_claim_id" };
      claimIds.add(claim.id);
      for (const evidenceId of claim.evidenceIds) {
        if (typeof evidenceId !== "string" || !evidenceById.has(evidenceId)) {
          return { ok: false, code: "unknown_evidence_reference" };
        }
        referenced.add(evidenceId);
      }
    }
    if (referenced.size !== evidenceById.size) {
      return { ok: false, code: "orphan_evidence" };
    }
    return { ok: true, claimCount: claims.length, evidenceCount: evidence.length };
  } catch {
    return { ok: false, code: "inspection_failed" };
  }
}
