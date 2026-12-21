/**
 * Fail-closed admission policy for Hoid's private Cosmere reading catalogue.
 *
 * This registry records bibliographic identity only. It does not assert that
 * EPUB bytes, chapter text, or narrative summaries are present in the runtime.
 */

export const CATALOG_REVISION = "hoid-private-catalog-v1";

export const PRIVATE_WORK_CATALOG = Object.freeze({
  "mistborn-final-empire": "El Imperio Final",
  "mistborn-well-of-ascension": "El Pozo de la Ascensión",
  "mistborn-hero-of-ages": "El Héroe de las Eras",
  "mistborn-alloy-of-law": "Aleación de ley",
  "mistborn-shadows-of-self": "Sombras de identidad",
  "mistborn-bands-of-mourning": "Brazales de Duelo",
  "mistborn-lost-metal": "El metal perdido",
  "warbreaker": "El aliento de los dioses",
  "elantris": "Elantris",
  "white-sand-vol-1": "Arena blanca vol. 1",
  "white-sand-vol-2": "Arena blanca vol. 2",
  "white-sand-vol-3": "Arena blanca vol. 3",
  "tress-emerald-sea": "Trenza del mar Esmeralda",
  "yumi-nightmare-painter": "Yumi y el pintor de pesadillas",
  "sunlit-man": "El Hombre Iluminado",
  "embers-dark": "Islas de la ascuaoscura",
  "arcanum-unbounded": "Arcanum ilimitado",
  "stormlight-1": "El Archivo de las Tormentas — novela 1",
  "stormlight-2": "El Archivo de las Tormentas — novela 2",
  "stormlight-3": "El Archivo de las Tormentas — novela 3",
  "stormlight-4": "El Archivo de las Tormentas — novela 4",
  "stormlight-5": "El Archivo de las Tormentas — novela 5",
  "edgedancer": "Danzante del Filo",
  "dawnshard": "Esquirla del amanecer"
});

const VERIFIED_PROVENANCE = new Set(["metadata_verified", "structure_verified"]);
const ALLOWED_KEYS = new Set([
  "workId", "scope", "provenanceStatus", "catalogRevision",
  "containsNarrativePayload"
]);

function readDataRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;

  // Reflect.ownKeys also sees symbols and non-enumerable properties.
  // Read descriptors instead of properties so getters are never executed.
  const keys = Reflect.ownKeys(value);
  const record = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string" || !ALLOWED_KEYS.has(key)) return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      return null;
    }
    record[key] = descriptor.value;
  }
  return record;
}

/**
 * Decide whether a source may enter ordinary retrieval.
 *
 * Cross-work scope, unknown work IDs, unverified provenance, and narrative
 * payload ingestion are rejected. This function never authorizes spoiler
 * visibility for a reader; per-reader progress authorization remains separate.
 */
export function evaluateSourceAdmission(source) {
  try {
    const record = readDataRecord(source);
    if (!record) return deny("invalid_source_record");
    if (typeof record.workId !== "string" || !record.workId.trim()) {
      return deny("missing_work_id");
    }
    if (!Object.hasOwn(PRIVATE_WORK_CATALOG, record.workId)) {
      return deny("work_not_in_private_catalog");
    }
    if (record.catalogRevision !== CATALOG_REVISION) {
      return deny("catalog_revision_mismatch");
    }
    if (record.scope !== "single_work") {
      return deny("scope_not_single_work");
    }
    if (!VERIFIED_PROVENANCE.has(record.provenanceStatus)) {
      return deny("provenance_not_verified");
    }
    if (record.containsNarrativePayload !== false) {
      return deny("narrative_payload_not_admissible");
    }
    return Object.freeze({
      admitted: true,
      workId: record.workId,
      catalogRevision: CATALOG_REVISION,
      admissionBasis: "bibliographic_metadata_only"
    });
  } catch {
    // Reflection traps, revoked proxies, and malformed objects fail closed.
    return deny("source_validation_failed");
  }
}

function deny(reason) {
  return Object.freeze({ admitted: false, reason });
}
