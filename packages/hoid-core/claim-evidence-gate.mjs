const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;

function readDataRecord(value, keys) {
  if (!isRecord(value)) return null;
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== keys.length || keys.some(key => !ownKeys.includes(key))) return null;
  const result = {};
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
    result[key] = descriptor.value;
  }
  return result;
}

function readDenseArray(value) {
  if (!Array.isArray(value)) return null;
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    if (!Object.hasOwn(value, index)) return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
    result.push(descriptor.value);
  }
  return result;
}

const nonEmptyString = value => typeof value === "string" && value.trim().length > 0;
const deny = code => Object.freeze({ allowed: false, code });

/**
 * Validate a metadata-only claim/evidence bundle against a server-owned
 * reading boundary. This gate does not inspect prose or infer canon: it only
 * proves that every claim has verified, in-bound, non-quarantined evidence.
 */
export function validateClaimEvidenceBundle(input, trustedBoundary) {
  const bundle = readDataRecord(input, [
    "subjectId", "workId", "editionId", "progressRevision", "maxUnitOrder", "evidence", "claims"
  ]);
  const boundary = readDataRecord(trustedBoundary, [
    "subjectId", "workId", "editionId", "revision", "maxUnitOrder"
  ]);
  if (!bundle || !boundary) return deny("INVALID_RECORD_SHAPE");

  for (const key of ["subjectId", "workId", "editionId", "progressRevision"]) {
    if (!nonEmptyString(bundle[key]) || !nonEmptyString(boundary[key === "progressRevision" ? "revision" : key])) {
      return deny("INVALID_BOUNDARY_IDENTITY");
    }
  }
  if (bundle.subjectId !== boundary.subjectId ||
      bundle.workId !== boundary.workId ||
      bundle.editionId !== boundary.editionId ||
      bundle.progressRevision !== boundary.revision ||
      !Number.isSafeInteger(bundle.maxUnitOrder) ||
      !Number.isSafeInteger(boundary.maxUnitOrder) ||
      bundle.maxUnitOrder !== boundary.maxUnitOrder ||
      bundle.maxUnitOrder < 0) {
    return deny("BOUNDARY_MISMATCH");
  }

  const evidenceItems = readDenseArray(bundle.evidence);
  const claims = readDenseArray(bundle.claims);
  if (!evidenceItems || !claims || evidenceItems.length === 0 || claims.length === 0) {
    return deny("EMPTY_OR_INVALID_EVIDENCE_SET");
  }

  const evidenceById = new Map();
  for (const item of evidenceItems) {
    const evidence = readDataRecord(item, [
      "id", "sourceId", "workId", "editionId", "unitOrder",
      "verification", "quarantined", "lineageQuarantined"
    ]);
    if (!evidence || !["id", "sourceId", "workId", "editionId"].every(key => nonEmptyString(evidence[key])) ||
        !Number.isSafeInteger(evidence.unitOrder) || evidence.unitOrder < 0 ||
        evidence.verification !== "verified" ||
        evidence.quarantined !== false ||
        evidence.lineageQuarantined !== false) {
      return deny("UNVERIFIED_OR_QUARANTINED_EVIDENCE");
    }
    if (evidence.workId !== boundary.workId || evidence.editionId !== boundary.editionId) {
      return deny("EVIDENCE_SCOPE_MISMATCH");
    }
    if (evidence.unitOrder > boundary.maxUnitOrder) return deny("EVIDENCE_BEYOND_READING_BOUNDARY");
    if (evidenceById.has(evidence.id)) return deny("DUPLICATE_EVIDENCE_ID");
    evidenceById.set(evidence.id, evidence);
  }

  const claimIds = new Set();
  const referencedEvidence = new Set();
  for (const item of claims) {
    const claim = readDataRecord(item, ["id", "evidenceIds"]);
    const evidenceIds = claim && readDenseArray(claim.evidenceIds);
    if (!claim || !nonEmptyString(claim.id) || !evidenceIds || evidenceIds.length === 0 ||
        evidenceIds.some(id => !nonEmptyString(id))) return deny("INVALID_CLAIM");
    if (claimIds.has(claim.id)) return deny("DUPLICATE_CLAIM_ID");
    claimIds.add(claim.id);
    for (const id of evidenceIds) {
      if (!evidenceById.has(id)) return deny("CLAIM_WITHOUT_VERIFIED_EVIDENCE");
      referencedEvidence.add(id);
    }
  }
  if (referencedEvidence.size !== evidenceById.size) return deny("UNREFERENCED_EVIDENCE");

  return Object.freeze({
    allowed: true,
    code: "CLAIM_EVIDENCE_BOUND",
    claimCount: claims.length,
    evidenceCount: evidenceItems.length,
    subjectId: boundary.subjectId,
    workId: boundary.workId,
    editionId: boundary.editionId,
    progressRevision: boundary.revision
  });
}
