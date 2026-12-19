const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}

/**
 * Structural checks are local. Semantic entailment is delegated to an injected
 * verifier port; this module never treats citation membership as proof.
 * The verifier must be an independently configured service, not the generator.
 */
export async function validateClaimSupport({ claims, evidenceById, context, verifier }) {
  if (!Array.isArray(claims) || claims.length === 0 || !isRecord(evidenceById) ||
      !isRecord(context) || !nonEmpty(context.workId) || !nonEmpty(context.editionId) ||
      !nonEmpty(context.progressRevision) || !verifier || typeof verifier.verifyClaim !== "function") {
    return deny("invalid-input");
  }

  const claimIds = new Set();
  const audit = [];
  for (const claim of claims) {
    if (!isRecord(claim) || !nonEmpty(claim.id) || !nonEmpty(claim.text) ||
        !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0 ||
        claimIds.has(claim.id)) return deny("invalid-claim");
    claimIds.add(claim.id);

    const ids = new Set();
    const evidence = [];
    for (const id of claim.evidenceIds) {
      if (!nonEmpty(id) || ids.has(id) || !own(evidenceById, id)) return deny("invalid-evidence-reference");
      ids.add(id);
      const item = evidenceById[id];
      if (!isRecord(item) || item.authorization !== "allowed" ||
          item.workId !== context.workId || item.editionId !== context.editionId ||
          item.progressRevision !== context.progressRevision || !nonEmpty(item.unitId) ||
          !nonEmpty(item.digest)) return deny("unauthorized-or-stale-evidence");
      evidence.push(Object.freeze({ id, unitId: item.unitId, digest: item.digest }));
    }

    let result;
    try {
      result = await verifier.verifyClaim(Object.freeze({
        claim: Object.freeze({ id: claim.id, text: claim.text }),
        evidence: Object.freeze(evidence),
        context: Object.freeze({
          workId: context.workId,
          editionId: context.editionId,
          progressRevision: context.progressRevision
        })
      }));
    } catch {
      return deny("verifier-unavailable");
    }

    if (!isRecord(result) || result.decision !== "supported" ||
        !Array.isArray(result.checkedEvidenceIds) ||
        result.checkedEvidenceIds.length !== ids.size ||
        new Set(result.checkedEvidenceIds).size !== ids.size ||
        result.checkedEvidenceIds.some(id => !ids.has(id))) {
      return deny("claim-not-semantically-supported");
    }
    audit.push(Object.freeze({ claimId: claim.id, checkedEvidenceIds: Object.freeze([...ids]) }));
  }
  return Object.freeze({ allowed: true, reason: "all-claims-supported", audit: Object.freeze(audit) });
}
