/**
 * Provider-neutral claim/evidence verification boundary.
 * Validates provenance and reading authorization, not semantic entailment.
 */
const CLAIM_TYPES = new Set(["fact", "interpretation", "theory"]);
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function readData(record, key) {
  if (!isPlainRecord(record)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && hasOwn(descriptor, "value") ? descriptor.value : undefined;
}
function nonEmptyString(value) { return typeof value === "string" && value.trim().length > 0; }
function safeArray(value) {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i += 1) if (!hasOwn(value, i)) return false;
  return true;
}

/**
 * Rejected results intentionally omit claim text and evidence payloads.
 */
export function verifyClaimEvidence(input) {
  const context = readData(input, "readingContext");
  const claims = readData(input, "claims");
  const evidenceItems = readData(input, "evidence");
  if (!isPlainRecord(context) || !safeArray(claims) || !safeArray(evidenceItems)) {
    return { accepted: [], rejected: [{ claimId: null, reasons: ["INVALID_ENVELOPE"] }], ok: false };
  }
  const contextFields = ["bookId", "editionId", "manifestId"];
  const frontier = readData(context, "frontierOrdinal");
  const contextValid = readData(context, "progressVerified") === true
    && contextFields.every((field) => nonEmptyString(readData(context, field)))
    && Number.isSafeInteger(frontier) && frontier >= 0;
  if (!contextValid) {
    return { accepted: [], rejected: [{ claimId: null, reasons: ["READING_CONTEXT_NOT_VERIFIED"] }], ok: false };
  }
  const evidenceById = new Map();
  for (const item of evidenceItems) {
    const id = readData(item, "id");
    if (nonEmptyString(id) && !evidenceById.has(id)) evidenceById.set(id, item);
  }
  const accepted = [];
  const rejected = [];
  const seenClaimIds = new Set();
  for (const claim of claims) {
    const claimId = readData(claim, "id");
    const reasons = [];
    const type = readData(claim, "type");
    const claimText = readData(claim, "text");
    const evidenceIds = readData(claim, "evidenceIds");
    if (!nonEmptyString(claimId)) reasons.push("CLAIM_ID_INVALID");
    else if (seenClaimIds.has(claimId)) reasons.push("CLAIM_ID_DUPLICATE");
    else seenClaimIds.add(claimId);
    if (!CLAIM_TYPES.has(type)) reasons.push("CLAIM_TYPE_INVALID");
    if (!nonEmptyString(claimText)) reasons.push("CLAIM_TEXT_INVALID");
    if (!safeArray(evidenceIds) || evidenceIds.length === 0 || evidenceIds.some((id) => !nonEmptyString(id))) {
      reasons.push("EVIDENCE_REFERENCES_REQUIRED");
    }
    if (safeArray(evidenceIds) && evidenceIds.length > 0) {
      for (const evidenceId of evidenceIds) {
        const evidence = evidenceById.get(evidenceId);
        if (!evidence) { reasons.push("EVIDENCE_NOT_FOUND"); continue; }
        if (readData(evidence, "authorized") !== true || readData(evidence, "provenanceVerified") !== true) {
          reasons.push("EVIDENCE_NOT_AUTHORIZED");
        }
        if (readData(evidence, "bookId") !== readData(context, "bookId")) reasons.push("BOOK_MISMATCH");
        if (readData(evidence, "editionId") !== readData(context, "editionId")) reasons.push("EDITION_MISMATCH");
        if (readData(evidence, "manifestId") !== readData(context, "manifestId")) reasons.push("MANIFEST_MISMATCH");
        const ordinal = readData(evidence, "unitOrdinal");
        if (!Number.isSafeInteger(ordinal) || ordinal < 0 || ordinal > frontier) {
          reasons.push("EVIDENCE_BEYOND_READING_FRONTIER");
        }
        if (readData(evidence, "scope") !== "book-local") reasons.push("EVIDENCE_SCOPE_NOT_BOOK_LOCAL");
      }
    }
    const uniqueReasons = [...new Set(reasons)];
    if (uniqueReasons.length) rejected.push({
      claimId: nonEmptyString(claimId) ? claimId : null,
      reasons: uniqueReasons,
    });
    else accepted.push({ id: claimId, type, text: claimText, evidenceIds: [...evidenceIds] });
  }
  return { accepted, rejected, ok: rejected.length === 0 };
}
