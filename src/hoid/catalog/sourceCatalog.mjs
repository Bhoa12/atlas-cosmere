/**
 * Canonical metadata-only inventory for reader-provided Cosmere sources.
 * No EPUB bytes, extracted prose, chapter claims, or inferred reading order.
 */
const cosmereTitles = [
  "El Imperio Final",
  "El Pozo de la Ascensión",
  "El Héroe de las Eras",
  "Aleación de ley",
  "Sombras de identidad",
  "Brazales de Duelo",
  "El metal perdido",
  "El aliento de los dioses",
  "Elantris",
  "Arena blanca vol. 1",
  "Arena blanca vol. 2",
  "Arena blanca vol. 3",
  "Trenza del mar Esmeralda",
  "Yumi y el pintor de pesadillas",
  "El Hombre Iluminado",
  "Islas de la ascuaoscura",
  "Arcanum ilimitado"
];

const entries = cosmereTitles.map((title, index) => ({
  id: `cosmere-epub-${String(index + 1).padStart(2, "0")}`,
  title,
  sourceId: "cosmere-epub",
  sourceKind: "reader-provided-epub",
  metadataStatus: "declared-from-user-index",
  contentStatus: "not-ingested",
  chapterMapStatus: "unverified",
  evidenceStatus: "unavailable"
}));

export const sourceBundles = Object.freeze([
  Object.freeze({
    id: "cosmere-epub",
    label: "cosmere.epub",
    declaredWorkCount: 17,
    metadataStatus: "declared-from-user-index",
    contentStatus: "not-ingested"
  }),
  Object.freeze({
    id: "roshar-epub-bundle",
    label: "EPUBs de Roshar",
    declaredWorkCount: 7,
    metadataStatus: "partially-declared",
    contentStatus: "not-ingested",
    unresolvedTitleCount: 5,
    namedWorks: Object.freeze(["Danzante del Filo", "Esquirla del amanecer"])
  })
]);

export const sourceCatalog = Object.freeze([
  ...entries.map(entry => Object.freeze(entry)),
  Object.freeze({
    id: "roshar-danzante-del-filo",
    title: "Danzante del Filo",
    sourceId: "roshar-epub-bundle",
    sourceKind: "reader-provided-epub",
    metadataStatus: "declared-by-title",
    contentStatus: "not-ingested",
    chapterMapStatus: "unverified",
    evidenceStatus: "unavailable"
  }),
  Object.freeze({
    id: "roshar-esquirla-del-amanecer",
    title: "Esquirla del amanecer",
    sourceId: "roshar-epub-bundle",
    sourceKind: "reader-provided-epub",
    metadataStatus: "declared-by-title",
    contentStatus: "not-ingested",
    chapterMapStatus: "unverified",
    evidenceStatus: "unavailable"
  })
]);

export function getCatalogEntry(id) {
  return sourceCatalog.find(entry => entry.id === id) ?? null;
}

export function getSourceBundle(id) {
  return sourceBundles.find(bundle => bundle.id === id) ?? null;
}

/**
 * This inventory is not an authorization source. It must never be used to
 * grant chapter access or claim that a passage has been retrieved.
 */
export function isEvidenceReady(entry) {
  return Boolean(entry)
    && entry.contentStatus === "ingested"
    && entry.chapterMapStatus === "verified"
    && entry.evidenceStatus === "verified";
}
