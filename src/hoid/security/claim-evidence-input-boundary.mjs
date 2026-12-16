import { authorizeClaimEvidenceSet } from "./claim-evidence-authorization.mjs";

const MAX_CLAIMS = 200;
const MAX_EVIDENCE = 500;
const MAX_UNITS_PER_EVIDENCE = 100;
const MAX_EVIDENCE_PER_CLAIM = 100;
const MAX_WORKS = 100;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

const deny = (code) => ({ allowed: false, code });

function plainDataObject(value, expectedKeys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== expectedKeys.length || keys.some((key) => !expectedKeys.includes(key))) return null;
    const result = Object.create(null);
    for (const key of expectedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function boundedDataArray(value, maxLength) {
  try {
    if (!Array.isArray(value)) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !Object.hasOwn(lengthDescriptor, "value") ||
        !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 1 ||
        lengthDescriptor.value > maxLength) return null;
    const length = lengthDescriptor.value;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 ||
        keys.some((key) => key !== "length" &&
          !(typeof key === "string" && /^(0|[1-9][0-9]*)$/.test(key) &&
            Number(key) < length))) return null;
    const result = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result.push(descriptor.value);
    }
    return result;
  } catch {
    return null;
  }
}

function normalizeProgress(input) {
  const root = plainDataObject(input, ["byWork"]);
  if (!root || !root.byWork || typeof root.byWork !== "object" ||
      Array.isArray(root.byWork)) return null;
  try {
    const proto = Object.getPrototypeOf(root.byWork);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(root.byWork);
    if (keys.length < 1 || keys.length > MAX_WORKS ||
        keys.some((key) => typeof key !== "string" || !ID.test(key))) return null;
    const byWork = Object.create(null);
    for (const workId of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(root.byWork, workId);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      const state = plainDataObject(descriptor.value, ["editionId", "throughChapter"]);
      if (!state || typeof state.editionId !== "string" || !ID.test(state.editionId) ||
          !Number.isSafeInteger(state.throughChapter) || state.throughChapter < 0) return null;
      byWork[workId] = { editionId: state.editionId, throughChapter: state.throughChapter };
    }
    return { byWork };
  } catch {
    return null;
  }
}

/**
 * Validates and snapshots all untrusted claim/evidence/progress inputs before
 * invoking the metadata-only authorization core. No getters are executed.
 */
export function authorizeClaimEvidenceInput(input) {
  const root = plainDataObject(input, ["claims", "evidenceRecords", "progress"]);
  if (!root) return deny("INVALID_OR_UNSAFE_INPUT");
  const safeClaims = boundedDataArray(root.claims, MAX_CLAIMS);
  const safeEvidence = boundedDataArray(root.evidenceRecords, MAX_EVIDENCE);
  const safeProgress = normalizeProgress(root.progress);
  if (!safeClaims || !safeEvidence || !safeProgress) return deny("INVALID_OR_UNSAFE_INPUT");

  const normalizedEvidence = [];
  for (const item of safeEvidence) {
    const record = plainDataObject(item, ["id", "sourceUnits"]);
    const units = record && boundedDataArray(record.sourceUnits, MAX_UNITS_PER_EVIDENCE);
    if (!record || typeof record.id !== "string" || !ID.test(record.id) || !units) {
      return deny("INVALID_OR_UNSAFE_EVIDENCE");
    }
    const sourceUnits = [];
    for (const rawUnit of units) {
      const unit = plainDataObject(rawUnit, ["workId", "editionId", "chapterOrdinal"]);
      if (!unit || typeof unit.workId !== "string" || !ID.test(unit.workId) ||
          typeof unit.editionId !== "string" || !ID.test(unit.editionId) ||
          !Number.isSafeInteger(unit.chapterOrdinal) || unit.chapterOrdinal < 1) {
        return deny("INVALID_OR_UNSAFE_SOURCE_UNIT");
      }
      sourceUnits.push({ workId: unit.workId, editionId: unit.editionId, chapterOrdinal: unit.chapterOrdinal });
    }
    normalizedEvidence.push({ id: record.id, sourceUnits });
  }

  const normalizedClaims = [];
  for (const rawClaim of safeClaims) {
    const claim = plainDataObject(rawClaim, ["id", "kind", "evidenceIds"]);
    const evidenceIds = claim && boundedDataArray(claim.evidenceIds, MAX_EVIDENCE_PER_CLAIM);
    if (!claim || typeof claim.id !== "string" || !ID.test(claim.id) ||
        !["fact", "inference", "hypothesis"].includes(claim.kind) || !evidenceIds ||
        evidenceIds.some((id) => typeof id !== "string" || !ID.test(id))) {
      return deny("INVALID_OR_UNSAFE_CLAIM");
    }
    normalizedClaims.push({ id: claim.id, kind: claim.kind, evidenceIds: [...evidenceIds] });
  }

  return authorizeClaimEvidenceSet({
    claims: normalizedClaims,
    evidenceRecords: normalizedEvidence,
    progress: safeProgress,
  });
}
