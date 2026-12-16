import { authorizeEvidence } from "./evidence-spoiler-gate.mjs";

const deny = (code, claimId = null) => ({ allowed: false, code, claimId });

function hasExactDataKeys(value, expected) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== expected.length || keys.some((key) => !expected.includes(key))) return false;
    return keys.every((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return descriptor && Object.hasOwn(descriptor, "value");
    });
  } catch {
    return false;
  }
}

/** Metadata-only, provider-neutral authorization of a complete claim set. */
export function authorizeClaimEvidenceSet({ claims, evidenceRecords, progress }) {
  if (!Array.isArray(claims) || claims.length === 0 ||
      !Array.isArray(evidenceRecords) || evidenceRecords.length === 0 ||
      !progress || typeof progress !== "object" || Array.isArray(progress)) {
    return deny("INVALID_INPUT");
  }

  const evidenceById = new Map();
  for (const record of evidenceRecords) {
    if (!hasExactDataKeys(record, ["id", "sourceUnits"]) ||
        typeof record.id !== "string" || !record.id || evidenceById.has(record.id) ||
        !Array.isArray(record.sourceUnits) || record.sourceUnits.length === 0 ||
        !record.sourceUnits.every((unit) =>
          hasExactDataKeys(unit, ["workId", "editionId", "chapterOrdinal"]))) {
      return deny("INVALID_OR_DUPLICATE_EVIDENCE");
    }
    evidenceById.set(record.id, record);
  }

  const claimIds = new Set();
  const receipts = [];
  const referencedEvidence = new Set();

  for (const claim of claims) {
    if (!hasExactDataKeys(claim, ["id", "kind", "evidenceIds"]) ||
        typeof claim.id !== "string" || !claim.id || claimIds.has(claim.id) ||
        !["fact", "inference", "hypothesis"].includes(claim.kind) ||
        !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
      return deny("INVALID_OR_DUPLICATE_CLAIM");
    }
    claimIds.add(claim.id);

    const uniqueIds = new Set(claim.evidenceIds);
    if (uniqueIds.size !== claim.evidenceIds.length ||
        [...uniqueIds].some((id) => typeof id !== "string" || !evidenceById.has(id))) {
      return deny("MISSING_OR_DUPLICATE_CLAIM_EVIDENCE", claim.id);
    }
    if (claim.kind !== "fact" && uniqueIds.size < 2) {
      return deny("INSUFFICIENT_INFERENCE_SUPPORT", claim.id);
    }

    for (const evidenceId of uniqueIds) {
      const result = authorizeEvidence({ evidence: evidenceById.get(evidenceId), progress });
      if (!result.allowed) return deny(result.code, claim.id);
      referencedEvidence.add(evidenceId);
    }
    receipts.push({ claimId: claim.id, evidenceIds: [...uniqueIds].sort() });
  }

  if (referencedEvidence.size !== evidenceById.size) return deny("UNREFERENCED_EVIDENCE");
  return { allowed: true, code: "CLAIM_EVIDENCE_SET_AUTHORIZED", receipts };
}
