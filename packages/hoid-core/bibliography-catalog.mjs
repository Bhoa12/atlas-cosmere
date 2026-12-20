/**
 * Metadata-only catalogue for user-declared private Cosmere/Roshar EPUB sources.
 * No EPUB bytes, excerpts, chapter claims, or derived summaries are stored here.
 */

const declaredWorks = [
  ["mistborn-final-empire", "El Imperio Final", "cosmere-epub"],
  ["mistborn-well-of-ascension", "El Pozo de la Ascensión", "cosmere-epub"],
  ["mistborn-hero-of-ages", "El Héroe de las Eras", "cosmere-epub"],
  ["mistborn-alloy-of-law", "Aleación de ley", "cosmere-epub"],
  ["mistborn-shadows-of-self", "Sombras de identidad", "cosmere-epub"],
  ["mistborn-bands-of-mourning", "Brazales de Duelo", "cosmere-epub"],
  ["mistborn-lost-metal", "El metal perdido", "cosmere-epub"],
  ["warbreaker", "El aliento de los dioses", "cosmere-epub"],
  ["elantris", "Elantris", "cosmere-epub"],
  ["white-sand-vol-1", "Arena blanca vol. 1", "cosmere-epub"],
  ["white-sand-vol-2", "Arena blanca vol. 2", "cosmere-epub"],
  ["white-sand-vol-3", "Arena blanca vol. 3", "cosmere-epub"],
  ["tress-emerald-sea", "Trenza del mar Esmeralda", "cosmere-epub"],
  [" yumi-nightmare-painter", "Yumi y el pintor de pesadillas", "cosmere-epub"],
  ["sunlit-man", "El Hombre Iluminado", "cosmere-epub"],
  ["isles-emberdark", "Islas de la ascuaoscura", "cosmere-epub"],
  ["arcanum-unbounded", "Arcanum ilimitado", "cosmere-epub"],
  ["stormlight-way-of-kings", "El camino de los reyes", "roshar-epubs"],
  ["stormlight-words-of-radiance", "Palabras radiantes", "roshar-epubs"],
  ["stormlight-oathbringer", "Juramentada", "roshar-epubs"],
  ["stormlight-rhythm-of-war", "El ritmo de la guerra", "roshar-epubs"],
  ["stormlight-wind-and-truth", "Viento y verdad", "roshar-epubs"],
  ["edgedancer", "Danzante del Filo", "roshar-epubs"],
  ["dawnshard", "Esquirla del amanecer", "roshar-epubs"],
];

const validSources = new Set(["cosmere-epub", "roshar-epubs"]);

function freezeWork([id, title, sourceBundle]) {
  return Object.freeze({
    id,
    title,
    sourceBundle,
    sourceAvailability: "declared_not_mounted",
    metadataVerified: true,
    contentImported: false,
    chapterStructure: "unknown",
  });
}

export const BIBLIOGRAPHY_CATALOG = Object.freeze(declaredWorks.map(freezeWork));

export function validateBibliographyCatalog(catalog = BIBLIOGRAPHY_CATALOG) {
  if (!Array.isArray(catalog)) throw new TypeError("catalog must be an array");
  const ids = new Set();
  for (const work of catalog) {
    if (!work || typeof work !== "object") throw new TypeError("work must be an object");
    if (typeof work.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(work.id)) {
      throw new TypeError("work.id must be a canonical lowercase slug");
    }
    if (ids.has(work.id)) throw new TypeError(`duplicate work id: ${work.id}`);
    ids.add(work.id);
    if (typeof work.title !== "string" || !work.title.trim()) throw new TypeError("work.title is required");
    if (!validSources.has(work.sourceBundle)) throw new TypeError("unknown source bundle");
    if (work.sourceAvailability !== "declared_not_mounted") {
      throw new TypeError("private source availability must remain explicit");
    }
    if (work.contentImported !== false || work.chapterStructure !== "unknown") {
      throw new TypeError("catalogue must not claim inaccessible EPUB content");
    }
  }
  return Object.freeze({ valid: true, count: catalog.length, ids: Object.freeze([...ids]) });
}

export function getBibliographyWork(workId, catalog = BIBLIOGRAPHY_CATALOG) {
  if (typeof workId !== "string" || !workId) return null;
  return catalog.find((work) => work.id === workId) ?? null;
}

export function listDeclaredWorks(sourceBundle, catalog = BIBLIOGRAPHY_CATALOG) {
  if (sourceBundle !== undefined && !validSources.has(sourceBundle)) return Object.freeze([]);
  return Object.freeze(catalog.filter((work) => sourceBundle === undefined || work.sourceBundle === sourceBundle));
}
