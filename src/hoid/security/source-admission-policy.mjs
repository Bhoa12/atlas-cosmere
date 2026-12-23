/**
 * Metadata-only admission policy for sources outside the reader's verified EPUBs.
 * External material is never narrative evidence by default.
 */

const EXTERNAL_CLASSES = new Set([
  "official_author_statement",
  "community_reference",
  "promotional_noncanonical",
  "unknown_external",
]);

export function evaluateSourceAdmission(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return Object.freeze({ allowed: false, code: "INVALID_SOURCE_RECORD" });
  }

  const {
    sourceId, sourceClass, origin, lifecycle, readerOwned,
    metadataVerified, editionId, manifestId, digest
  } = input;

  if (typeof sourceId !== "string" || sourceId.length === 0) {
    return Object.freeze({ allowed: false, code: "INVALID_SOURCE_ID" });
  }

  if (origin === "reader_private_epub") {
    const valid = readerOwned === true
      && lifecycle === "structurally_verified"
      && metadataVerified === true
      && typeof editionId === "string" && editionId.length > 0
      && typeof manifestId === "string" && manifestId.length > 0
      && typeof digest === "string" && /^[a-f0-9]{64}$/i.test(digest);

    return Object.freeze({
      allowed: valid,
      code: valid ? "PRIVATE_SOURCE_METADATA_ADMITTED" : "PRIVATE_SOURCE_NOT_VERIFIED",
      narrativeEvidenceEnabled: false
    });
  }

  if (EXTERNAL_CLASSES.has(sourceClass) || origin === "external") {
    return Object.freeze({
      allowed: false,
      code: sourceClass === "promotional_noncanonical"
        ? "NONCANONICAL_PROMOTIONAL_SOURCE"
        : "EXTERNAL_SOURCE_QUARANTINED",
      narrativeEvidenceEnabled: false
    });
  }

  return Object.freeze({
    allowed: false,
    code: "UNKNOWN_SOURCE_ORIGIN",
    narrativeEvidenceEnabled: false
  });
}
