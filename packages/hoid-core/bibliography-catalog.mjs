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
  ["yumi-nightmare-painter", "Yumi y el pintor de pesadillas", "cosmere-epub"],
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
const workKeys = [
  "id",
  "title",
  "sourceBundle",
  "sourceAvailability",
  "metadataVerified",
  "contentImported",
  "chapterStructure",
];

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

function readOwnData(object, key, label) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) {
    throw new TypeError(`${label}.${key} must be an own data property`);
  }
  return descriptor.value;
}

function readWork(work, index) {
  if (!work || typeof work !== "object") {
    throw new TypeError("work must be an object");
  }
  const prototype = Object.getPrototypeOf(work);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("work must be a plain data object");
  }
  const keys = Reflect.ownKeys(work);
  if (keys.length !== workKeys.length || workKeys.some((key) => !keys.includes(key))) {
    throw new TypeError("work has missing or unexpected properties");
  }
  const values = {};
  for (const key of workKeys) {
    values[key] = readOwnData(work, key, `work[${index}]`);
  }
  return values;
}

export function validateBibliographyCatalog(catalog = BIBLIOGRAPHY_CATALOG) {
  if (!Array.isArray(catalog) || Object.getPrototypeOf(catalog) !== Array.prototype) {
    throw new TypeError("catalog must be a plain array");
  }
  const length = readOwnData(catalog, "length", "catalog");
  if (!Number.isSafeInteger(length) || length < 0 || length > 256) {
    throw new TypeError("catalog length is invalid");
  }
  const keys = Reflect.ownKeys(catalog);
  if (keys.length !== length + 1 || keys.some((key) =>
    key !== "length" && !(typeof key === "string" && /^(0|[1-9]\d*)$/.test(key) && Number(key) < length)
  )) {
    throw new TypeError("catalog must be dense and contain no extra properties");
  }

  const ids = new Set();
  for (let index = 0; index < length; index += 1) {
    const work = readOwnData(catalog, String(index), "catalog");
    const values = readWork(work, index);
    if (typeof values.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.id)) {
      throw new TypeError("work.id must be a canonical lowercase slug");
    }
    if (ids.has(values.id)) throw new TypeError(`duplicate work id: ${values.id}`);
    ids.add(values.id);
    if (typeof values.title !== "string" || !values.title.trim()) {
      throw new TypeError("work.title is required");
    }
    if (!validSources.has(values.sourceBundle)) throw new TypeError("unknown source bundle");
    if (values.sourceAvailability !== "declared_not_mounted") {
      throw new TypeError("private source availability must remain explicit");
    }
    if (values.metadataVerified !== true) {
      throw new TypeError("declared catalogue metadata must be explicitly verified");
    }
    if (values.contentImported !== false || values.chapterStructure !== "unknown") {
      throw new TypeError("catalogue must not claim inaccessible EPUB content");
    }
  }
  return Object.freeze({ valid: true, count: length, ids: Object.freeze([...ids]) });
}

function snapshotWork(work, index) {
  return Object.freeze(readWork(work, index));
}

export function getBibliographyWork(workId, catalog = BIBLIOGRAPHY_CATALOG) {
  validateBibliographyCatalog(catalog);
  if (typeof workId !== "string" || !workId) return null;
  for (let index = 0; index < catalog.length; index += 1) {
    const work = readOwnData(catalog, String(index), "catalog");
    const snapshot = snapshotWork(work, index);
    if (snapshot.id === workId) return snapshot;
  }
  return null;
}

export function listDeclaredWorks(sourceBundle, catalog = BIBLIOGRAPHY_CATALOG) {
  validateBibliographyCatalog(catalog);
  if (sourceBundle !== undefined && !validSources.has(sourceBundle)) return Object.freeze([]);
  const result = [];
  for (let index = 0; index < catalog.length; index += 1) {
    const work = readOwnData(catalog, String(index), "catalog");
    const snapshot = snapshotWork(work, index);
    if (sourceBundle === undefined || snapshot.sourceBundle === sourceBundle) {
      result.push(snapshot);
    }
  }
  return Object.freeze(result);
}
