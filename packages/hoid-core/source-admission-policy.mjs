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
  " yumi-nightmare-painter": "Yumi y el pintor de pesadillas",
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

function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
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
    if (!isPlainRecord(source)) return deny("invalid_source_record");
    const allowedKeys = new Set([
      "workId", "scope", "provenanceStatus", "catalogRevision",
      "containsNarrativePayload"
    ]);
    if (Object.keys(source).some((key) => !allowedKeys.has(key))) {
      return deny("unexpected_source_field");
    }
    if (typeof source.workId !== "string" || !source.workId.trim()) {
      return deny("missing_work_id");
    }
    if (!Object.hasOwn(PRIVATE_WORK_CATALOG, source.workId)) {
      return deny("work_not_in_private_catalog");
    }
    if (source.catalogRevision !== CATALOG_REVISION) {
      return deny("catalog_revision_mismatch");
    }
    if (source.scope !== "single_work") {
      return deny("scope_not_single_work");
    }
    if (!VERIFIED_PROVENANCE.has(source.provenanceStatus)) {
      return deny("provenance_not_verified");
    }
    if (source.containsNarrativePayload !== false) {
      return deny("narrative_payload_not_admissible");
    }
    return Object.freeze({
      admitted: true,
      workId: source.workId,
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
