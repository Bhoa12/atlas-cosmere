/**
 * Conservative cross-work spoiler gate.
 * Same-work evidence is handled by the progress boundary; cross-work evidence
 * requires an explicitly verified grant. No inferred chronology or dependencies.
 */
export function authorizeCrossWorkEvidence({ progress, evidence, policy, verifyPolicy }) {
  const deny = (reason) => ({ ok: false, reason });
  try {
    if (!progress || progress.status !== "resolved" ||
        typeof progress.workId !== "string" ||
        typeof progress.editionId !== "string" ||
        typeof progress.revision !== "string" ||
        !evidence || typeof evidence.workId !== "string") {
      return deny("missing-or-unresolved-context");
    }

    if (evidence.workId === progress.workId) {
      return { ok: true, scope: "same-work", requiresProgressGate: true };
    }

    if (typeof verifyPolicy !== "function" || verifyPolicy(policy) !== true) {
      return deny("spoiler-policy-unverified");
    }
    if (!policy || policy.status !== "verified" ||
        typeof policy.policyId !== "string" || !policy.policyId.trim() ||
        typeof policy.revision !== "string" || !policy.revision.trim() ||
        !Array.isArray(policy.grants)) {
      return deny("invalid-spoiler-policy");
    }

    const grant = policy.grants.find(g =>
      g && g.readerWorkId === progress.workId &&
      g.readerEditionId === progress.editionId &&
      g.readerManifestRevision === progress.revision &&
      g.evidenceWorkId === evidence.workId &&
      Number.isSafeInteger(g.maxEvidenceOrdinal) && g.maxEvidenceOrdinal >= 0
    );

    if (!grant) return deny("cross-work-grant-missing");
    if (!Number.isSafeInteger(evidence.unitOrdinal) || evidence.unitOrdinal < 0 ||
        evidence.unitOrdinal > grant.maxEvidenceOrdinal) {
      return deny("cross-work-evidence-beyond-grant");
    }

    return {
      ok: true,
      scope: "cross-work",
      policyId: policy.policyId,
      policyRevision: policy.revision,
      grantId: grant.grantId,
    };
  } catch {
    return deny("invalid-input");
  }
}
