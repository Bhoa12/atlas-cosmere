/**
 * Hoid private-source catalogue.
 * Bibliographic declarations only: this file does not assert EPUB ingestion,
 * chapter availability, edition identity, or narrative verification.
 */
export const CATALOGUE_STATUS = "declared_not_ingested";

export const PRIVATE_COSMERE_CATALOGUE = Object.freeze([
  ["mistborn-final-empire", "El Imperio Final", "scadrial"],
  ["mistborn-well-ascension", "El Pozo de la Ascensión", "scadrial"],
  ["mistborn-hero-ages", "El Héroe de las Eras", "scadrial"],
  ["mistborn-alloy-law", "Aleación de ley", "scadrial"],
  ["mistborn-shadows-identity", "Sombras de identidad", "scadrial"],
  ["mistborn-bands-mourning", "Brazales de Duelo", "scadrial"],
  ["mistborn-lost-metal", "El metal perdido", "scadrial"],
  ["warbreaker", "El aliento de los dioses", "nalthis"],
  ["elantris", "Elantris", "sel"],
  ["white-sand-1", "Arena blanca vol. 1", "taldain"],
  ["white-sand-2", "Arena blanca vol. 2", "taldain"],
  ["white-sand-3", "Arena blanca vol. 3", "taldain"],
  ["tress-emerald-sea", "Trenza del mar Esmeralda", "lumar"],
  ["yumi-nightmare-painter", "Yumi y el pintor de pesadillas", "komashi"],
  ["sunlit-man", "El Hombre Iluminado", "canticle"],
  ["darkside-isles", "Islas de la ascuaoscura", "taldain"],
  ["arcanum-unbounded", "Arcanum ilimitado", "cosmere-anthology"]
].map(([id, title, world]) => Object.freeze({
  id, title, world, collection: "cosmere",
  sourceGroup: "cosmere.epub",
  status: CATALOGUE_STATUS,
  narrativeEvidenceEnabled: false
})));

export const PRIVATE_ROSHAR_CATALOGUE = Object.freeze([
  ["stormlight-way-of-kings", "El camino de los reyes", "novel"],
  ["stormlight-words-radiance", "Palabras radiantes", "novel"],
  ["stormlight-oathbringer", "Juramentada", "novel"],
  ["stormlight-rhythm-war", "El ritmo de la guerra", "novel"],
  ["stormlight-wind-truth", "Viento y verdad", "novel"],
  ["edgedancer", "Danzante del Filo", "novella"],
  ["dawnshard", "Esquirla del amanecer", "novella"]
].map(([id, title, format]) => Object.freeze({
  id, title, format, world: "roshar",
  collection: "stormlight",
  sourceGroup: "roshar-epubs",
  status: CATALOGUE_STATUS,
  narrativeEvidenceEnabled: false
})));

export const PRIVATE_SOURCE_CATALOGUE = Object.freeze([
  ...PRIVATE_COSMERE_CATALOGUE,
  ...PRIVATE_ROSHAR_CATALOGUE
]);

export function validatePrivateCatalogue(entries = PRIVATE_SOURCE_CATALOGUE) {
  if (!Array.isArray(entries) || entries.length !== 24) {
    return { valid: false, reason: "CATALOGUE_COUNT_MISMATCH" };
  }
  const ids = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== "string" || !entry.id ||
        typeof entry.title !== "string" || !entry.title ||
        ids.has(entry.id) ||
        entry.status !== CATALOGUE_STATUS ||
        entry.narrativeEvidenceEnabled !== false) {
      return { valid: false, reason: "CATALOGUE_ENTRY_INVALID" };
    }
    ids.add(entry.id);
  }
  return { valid: true, count: entries.length };
}
