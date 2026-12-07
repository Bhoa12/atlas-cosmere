const ACCESS = new Set(["available", "unavailable"]);
const UNIT_MAP = new Set(["verified", "unverified", "absent"]);

const isPlainRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;

/**
 * Validate a metadata-only result from a trusted source adapter.
 * This function does not open EPUBs or authorize passage retrieval.
 */
export function validateSourceAccessAttestation(entry, attestation) {
  try {
    if (!isPlainRecord(entry) || !isPlainRecord(attestation)) {
      return { valid: false, error: "attestation:expected_records" };
    }
    const allowed = new Set(["sourceId", "editionId", "accessStatus", "unitMapStatus", "checked"]);
    for (const key of Object.keys(attestation)) {
      if (!allowed.has(key)) return { valid: false, error: "attestation:unknown_field" };
    }
    if (!nonBlank(entry.sourceId) || attestation.sourceId !== entry.sourceId) {
      return { valid: false, error: "attestation:source_mismatch" };
    }
    if ((entry.editionId ?? null) !== (attestation.editionId ?? null)) {
      return { valid: false, error: "attestation:edition_mismatch" };
    }
    if (attestation.checked !== true) return { valid: false, error: "attestation:not_checked" };
    if (!ACCESS.has(attestation.accessStatus)) return { valid: false, error: "attestation:invalid_access_status" };
    if (!UNIT_MAP.has(attestation.unitMapStatus)) return { valid: false, error: "attestation:invalid_unit_map_status" };

    return {
      valid: true,
      sourceId: entry.sourceId,
      editionId: entry.editionId ?? null,
      accessStatus: attestation.accessStatus,
      unitMapStatus: attestation.unitMapStatus
    };
  } catch {
    return { valid: false, error: "attestation:inspection_failed" };
  }
}
