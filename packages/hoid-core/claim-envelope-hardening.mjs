const own = (value, key) => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
};
function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function snapshotDenseDataArray(value) {
  if (!Array.isArray(value)) return null;
  const length = own(value, "length");
  if (!Number.isSafeInteger(length) || length < 0) return null;
  const snapshot = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
    snapshot.push(descriptor.value);
  }
  return snapshot;
}
/** Structural validation only; not a sandbox for hostile Proxies. */
export function validateClaimEnvelope(input) {
  try {
    if (!isRecord(input)) return { allowed: false, code: "INVALID_ENVELOPE" };
    const claims = snapshotDenseDataArray(own(input, "claims"));
    if (!claims || claims.length === 0)
      return { allowed: false, code: "INVALID_CLAIM_COLLECTION" };
    for (let index = 0; index < claims.length; index += 1) {
      const claim = claims[index];
      if (!isRecord(claim)) return { allowed: false, code: "INVALID_CLAIM_RECORD", index };
      const classification = own(claim, "classification");
      if (!["confirmed", "interpretation", "theory", "unknown"].includes(classification))
        return { allowed: false, code: "INVALID_CLASSIFICATION", index };
      const rawEvidence = own(claim, "evidence");
      if (classification === "unknown") {
        if (rawEvidence !== undefined) {
          const evidence = snapshotDenseDataArray(rawEvidence);
          if (!evidence || evidence.length !== 0)
            return { allowed: false, code: "UNKNOWN_HAS_EVIDENCE", index };
        }
        continue;
      }
      const evidence = snapshotDenseDataArray(rawEvidence);
      if (!evidence || evidence.length === 0)
        return { allowed: false, code: "INVALID_EVIDENCE_COLLECTION", index };
      for (const locator of evidence) {
        if (!isRecord(locator)) return { allowed: false, code: "INVALID_EVIDENCE_RECORD", index };
        const sourceId = own(locator, "sourceId");
        const bookId = own(locator, "bookId");
        const chapterIndex = own(locator, "chapterIndex");
        if (typeof sourceId !== "string" || sourceId.length === 0 ||
            typeof bookId !== "string" || bookId.length === 0 ||
            !Number.isSafeInteger(chapterIndex) || chapterIndex < 0)
          return { allowed: false, code: "INVALID_EVIDENCE_LOCATOR", index };
      }
    }
    return { allowed: true, code: "ENVELOPE_VALID", claimCount: claims.length };
  } catch {
    return { allowed: false, code: "UNSAFE_INPUT" };
  }
}
