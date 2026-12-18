const TYPES = new Set(["fact", "inference", "hypothesis"]);
const deny = (code) => Object.freeze({ valid: false, code });
const MAX_EVIDENCE_IDS = 500;
const MAX_CLAIMS = 100;
const MAX_TEXT = 4000;

function readPlainRecord(value, required, allowed = required) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowed.includes(key)) ||
        required.some((key) => !keys.includes(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

// Snapshot only dense, ordinary arrays with own data properties. This rejects
// sparse arrays/accessors; callers must pass parsed JSON data, not live proxies.
function snapshotDenseArray(value, maxLength) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        value.length > maxLength) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const snapshot = [];
    for (let index = 0; index < value.length; index += 1) {
      const key = String(index);
      if (!keys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      snapshot.push(descriptor.value);
    }
    return snapshot;
  } catch {
    return null;
  }
}

function validId(value) {
  return typeof value === "string" && value.length > 0 &&
    value.length <= 160 && value.trim() === value;
}

/**
 * Structural gate for user-facing explanations.
 * authorizedEvidenceIds is a separate server-owned argument and MUST NOT
 * come from provider output. Semantic entailment remains a separate required port.
 */
export function validateExplanationEnvelope(input, authorizedEvidenceIds) {
  const envelope = readPlainRecord(input,
    ["summary", "summaryEvidenceIds", "claims"]);
  if (!envelope || typeof envelope.summary !== "string" ||
      envelope.summary.trim().length === 0 || envelope.summary.length > 12000) {
    return deny("INVALID_ENVELOPE");
  }

  const authorizedIds = snapshotDenseArray(authorizedEvidenceIds, MAX_EVIDENCE_IDS);
  const summaryIds = snapshotDenseArray(envelope.summaryEvidenceIds, MAX_EVIDENCE_IDS);
  const rawClaims = snapshotDenseArray(envelope.claims, MAX_CLAIMS);
  if (!authorizedIds || authorizedIds.length === 0 ||
      !summaryIds || summaryIds.length === 0 ||
      !rawClaims || rawClaims.length === 0) return deny("INVALID_ENVELOPE");

  const authorized = new Set();
  for (const id of authorizedIds) {
    if (!validId(id) || authorized.has(id)) return deny("INVALID_AUTHORIZED_EVIDENCE_SET");
    authorized.add(id);
  }

  const validateEvidenceRefs = (ids) => {
    const seen = new Set();
    for (const id of ids) {
      if (!validId(id) || !authorized.has(id) || seen.has(id)) return null;
      seen.add(id);
    }
    return Object.freeze([...seen]);
  };

  const safeSummaryEvidenceIds = validateEvidenceRefs(summaryIds);
  if (!safeSummaryEvidenceIds) return deny("UNAUTHORIZED_SUMMARY_EVIDENCE");

  const seenClaims = new Set();
  const claims = [];
  for (const raw of rawClaims) {
    const claim = readPlainRecord(raw, ["id", "kind", "text", "evidenceIds"]);
    if (!claim || !validId(claim.id) || seenClaims.has(claim.id) ||
        !TYPES.has(claim.kind) || typeof claim.text !== "string" ||
        claim.text.trim().length === 0 || claim.text.length > MAX_TEXT) {
      return deny("INVALID_CLAIM");
    }
    const rawEvidenceIds = snapshotDenseArray(claim.evidenceIds, MAX_EVIDENCE_IDS);
    if (!rawEvidenceIds || rawEvidenceIds.length === 0) return deny("INVALID_CLAIM");
    const evidenceIds = validateEvidenceRefs(rawEvidenceIds);
    if (!evidenceIds) return deny("UNAUTHORIZED_CLAIM_EVIDENCE");
    seenClaims.add(claim.id);
    claims.push(Object.freeze({
      id: claim.id,
      kind: claim.kind,
      text: claim.text,
      evidenceIds,
    }));
  }

  return Object.freeze({
    valid: true,
    value: Object.freeze({
      summary: envelope.summary,
      summaryEvidenceIds: safeSummaryEvidenceIds,
      claims: Object.freeze(claims),
    }),
  });
}
