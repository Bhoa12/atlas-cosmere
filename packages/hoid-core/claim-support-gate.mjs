const isRecord = value => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};
const field = (value, key) => {
  if (!isRecord(value)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
};
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const readArray = value => {
  if (!Array.isArray(value)) return null;
  const out = [];
  for (let i = 0; i < value.length; i += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
    out.push(descriptor.value);
  }
  return out;
};
function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}

/**
 * Structural checks are local. Semantic entailment is delegated to an injected
 * verifier port; this module never treats citation membership as proof.
 * The verifier must be an independently configured service, not the generator.
 * Inputs are read through own data descriptors so getters are never executed.
 */
export async function validateClaimSupport(input) {
  if (!isRecord(input)) return deny("invalid-input");
  const claims = field(input, "claims");
  const evidenceById = field(input, "evidenceById");
  const context = field(input, "context");
  const verifier = field(input, "verifier");
  const claimList = readArray(claims);
  const workId = field(context, "workId");
  const editionId = field(context, "editionId");
  const progressRevision = field(context, "progressRevision");
  if (!claimList || claimList.length === 0 || !isRecord(evidenceById) ||
      !nonEmpty(workId) || !nonEmpty(editionId) || !nonEmpty(progressRevision) ||
      !isRecord(verifier) || typeof field(verifier, "verifyClaim") !== "function") {
    return deny("invalid-input");
  }

  const claimIds = new Set();
  const audit = [];
  for (const claim of claimList) {
    const id = field(claim, "id");
    const text = field(claim, "text");
    const evidenceIds = readArray(field(claim, "evidenceIds"));
    if (!isRecord(claim) || !nonEmpty(id) || !nonEmpty(text) ||
        !evidenceIds || evidenceIds.length === 0 || claimIds.has(id)) return deny("invalid-claim");
    claimIds.add(id);

    const ids = new Set();
    const evidence = [];
    for (const evidenceId of evidenceIds) {
      if (!nonEmpty(evidenceId) || ids.has(evidenceId)) return deny("invalid-evidence-reference");
      ids.add(evidenceId);
      const item = field(evidenceById, evidenceId);
      if (!isRecord(item) || field(item, "authorization") !== "allowed" ||
          field(item, "workId") !== workId || field(item, "editionId") !== editionId ||
          field(item, "progressRevision") !== progressRevision ||
          !nonEmpty(field(item, "unitId")) || !nonEmpty(field(item, "digest"))) {
        return deny("unauthorized-or-stale-evidence");
      }
      evidence.push(Object.freeze({
        id: evidenceId,
        unitId: field(item, "unitId"),
        digest: field(item, "digest")
      }));
    }

    let result;
    try {
      result = await field(verifier, "verifyClaim")(Object.freeze({
        claim: Object.freeze({ id, text }),
        evidence: Object.freeze(evidence),
        context: Object.freeze({ workId, editionId, progressRevision })
      }));
    } catch {
      return deny("verifier-unavailable");
    }

    const checked = readArray(field(result, "checkedEvidenceIds"));
    if (!isRecord(result) || field(result, "decision") !== "supported" ||
        !checked || checked.length !== ids.size ||
        new Set(checked).size !== ids.size ||
        checked.some(evidenceId => !ids.has(evidenceId))) {
      return deny("claim-not-semantically-supported");
    }
    audit.push(Object.freeze({ claimId: id, checkedEvidenceIds: Object.freeze([...ids]) }));
  }
  return Object.freeze({ allowed: true, reason: "all-claims-supported", audit: Object.freeze(audit) });
}
