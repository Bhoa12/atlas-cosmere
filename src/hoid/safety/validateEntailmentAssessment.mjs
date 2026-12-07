/**
 * Validates provider output against the exact entailment request.
 * Rejects missing/duplicate claims, unknown evidence, and version drift.
 * Returns identifiers only; it does not determine semantic entailment.
 */
export function validateEntailmentAssessment({ request, assessments }) {
  try {
    if (!request || !Array.isArray(request.claims) || request.claims.length === 0 ||
        !Array.isArray(request.evidence) || request.evidence.length === 0 ||
        !Array.isArray(assessments) || assessments.length !== request.claims.length) {
      return { status: "abstain", reason: "invalid-assessment-shape" };
    }
    const claims = new Set();
    for (const claim of request.claims) {
      if (!claim || typeof claim.id !== "string" || !claim.id.trim() || claims.has(claim.id)) {
        return { status: "abstain", reason: "invalid-request-claims" };
      }
      claims.add(claim.id);
    }
    const evidence = new Map();
    for (const item of request.evidence) {
      if (!item || typeof item.id !== "string" || !item.id.trim() ||
          typeof item.version !== "string" || !item.version.trim() || evidence.has(item.id)) {
        return { status: "abstain", reason: "invalid-request-evidence" };
      }
      evidence.set(item.id, item.version);
    }
    const seen = new Set();
    const normalized = [];
    for (const item of assessments) {
      if (!item || typeof item.claimId !== "string" || !claims.has(item.claimId) ||
          seen.has(item.claimId) ||
          !["supported", "unsupported", "uncertain"].includes(item.verdict) ||
          !Array.isArray(item.evidence)) {
        return { status: "reject", reason: "invalid-verdict" };
      }
      seen.add(item.claimId);
      const used = new Set();
      const refs = [];
      for (const ref of item.evidence) {
        if (!ref || typeof ref.id !== "string" || typeof ref.version !== "string" ||
            !evidence.has(ref.id) || evidence.get(ref.id) !== ref.version || used.has(ref.id)) {
          return { status: "reject", reason: "unknown-or-stale-evidence" };
        }
        used.add(ref.id);
        refs.push({ id: ref.id, version: ref.version });
      }
      if (item.verdict === "supported" && refs.length === 0) {
        return { status: "reject", reason: "supported-without-evidence" };
      }
      normalized.push({ claimId: item.claimId, verdict: item.verdict, evidence: refs });
    }
    return { status: "valid", assessments: normalized };
  } catch {
    return { status: "abstain", reason: "malformed-input" };
  }
}
