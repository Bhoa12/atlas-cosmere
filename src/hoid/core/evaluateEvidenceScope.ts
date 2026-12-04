/**
 * Per-work authorization boundary for Hoid IA.
 *
 * Inputs must be host-verified snapshots. This pure module does not retrieve
 * sources, authenticate receipts, or publish answers. Untrusted objects can
 * still throw from getters/proxies, so evaluation fails closed on exceptions.
 */
export interface WorkAuthorization {
  workId: string;
  editionId: string;
  manifestRevision: string;
  /** Upper bound explicitly authorized for this response. */
  authorizedThrough: number;
}

export interface ScopedEvidence {
  id: string;
  workId: string;
  editionId: string;
  manifestRevision: string;
  sectionOrdinal: number;
  provenanceVerified: boolean;
}

export type ScopeDecision =
  | { allowed: true; evidenceIds: readonly string[] }
  | { allowed: false; reason: "invalid-input" | "empty-evidence" | "duplicate-authorization" |
      "unauthorized-work" | "edition-mismatch" | "manifest-mismatch" |
      "unverified-provenance" | "outside-authorized-range" };

/**
 * Fail closed. An authorization is deliberately narrower than reading progress;
 * every evidence item must match its exact work, edition and manifest revision.
 * A successful decision requires at least one evidence item.
 * Malformed or hostile runtime objects produce invalid-input, never an exception.
 */
export function evaluateEvidenceScope(
  authorizations: readonly WorkAuthorization[],
  evidence: readonly ScopedEvidence[],
): ScopeDecision {
  try {
    if (!Array.isArray(authorizations) || !Array.isArray(evidence)) {
      return { allowed: false, reason: "invalid-input" };
    }
    if (evidence.length === 0) {
      return { allowed: false, reason: "empty-evidence" };
    }

    const byWork = new Map<string, WorkAuthorization>();
    for (const a of authorizations) {
      if (!a || typeof a.workId !== "string" || !a.workId ||
          typeof a.editionId !== "string" || !a.editionId ||
          typeof a.manifestRevision !== "string" || !a.manifestRevision ||
          !Number.isSafeInteger(a.authorizedThrough) || a.authorizedThrough < 0) {
        return { allowed: false, reason: "invalid-input" };
      }
      if (byWork.has(a.workId)) {
        return { allowed: false, reason: "duplicate-authorization" };
      }
      byWork.set(a.workId, a);
    }

    const seen = new Set<string>();
    const accepted: string[] = [];
    for (const e of evidence) {
      if (!e || typeof e.id !== "string" || !e.id || seen.has(e.id) ||
          typeof e.workId !== "string" || !e.workId ||
          typeof e.editionId !== "string" || !e.editionId ||
          typeof e.manifestRevision !== "string" || !e.manifestRevision ||
          !Number.isSafeInteger(e.sectionOrdinal) || e.sectionOrdinal < 0) {
        return { allowed: false, reason: "invalid-input" };
      }
      seen.add(e.id);
      const a = byWork.get(e.workId);
      if (!a) return { allowed: false, reason: "unauthorized-work" };
      if (e.editionId !== a.editionId) return { allowed: false, reason: "edition-mismatch" };
      if (e.manifestRevision !== a.manifestRevision) return { allowed: false, reason: "manifest-mismatch" };
      if (e.provenanceVerified !== true) return { allowed: false, reason: "unverified-provenance" };
      if (e.sectionOrdinal > a.authorizedThrough) {
        return { allowed: false, reason: "outside-authorized-range" };
      }
      accepted.push(e.id);
    }

    return { allowed: true, evidenceIds: Object.freeze(accepted) };
  } catch {
    return { allowed: false, reason: "invalid-input" };
  }
}
