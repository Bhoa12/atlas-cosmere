const COSMERE = [
  ["mistborn-final-empire", "El Imperio Final"],
  ["mistborn-well-of-ascension", "El Pozo de la Ascensión"],
  ["mistborn-hero-of-ages", "El Héroe de las Eras"],
  ["mistborn-alloy-of-law", "Aleación de ley"],
  ["mistborn-shadows-of-self", "Sombras de identidad"],
  ["mistborn-bands-of-mourning", "Brazales de Duelo"],
  ["mistborn-lost-metal", "El metal perdido"],
  ["warbreaker", "El aliento de los dioses"],
  ["elantris", "Elantris"],
  ["white-sand-1", "Arena blanca, volumen 1"],
  ["white-sand-2", "Arena blanca, volumen 2"],
  ["white-sand-3", "Arena blanca, volumen 3"],
  ["tress-emerald-sea", "Trenza del mar Esmeralda"],
  [" yumi-painter-nightmares", "Yumi y el pintor de pesadillas"],
  ["sunlit-man", "El Hombre Iluminado"],
  ["isles-emberdark", "Islas de la ascuaoscura"],
  ["arcanum-unbounded", "Arcanum ilimitado"]
].map(([sourceId, declaredTitle]) => ({ sourceId, declaredTitle, collectionId: "cosmere-epub" }));

const ROSHAR = [
  ...Array.from({ length: 5 }, (_, i) => ({
    sourceId: `roshar-main-${i + 1}`,
    declaredTitle: `Novela principal de Roshar ${i + 1}`,
    collectionId: "roshar-epubs"
  })),
  { sourceId: "edgedancer", declaredTitle: "Danzante del Filo", collectionId: "roshar-epubs" },
  { sourceId: "dawnshard", declaredTitle: "Esquirla del amanecer", collectionId: "roshar-epubs" }
];

export const EXPECTED_PRIVATE_CATALOG = Object.freeze(
  [...COSMERE, ...ROSHAR].map((entry) => Object.freeze(entry))
);

const REPORT_KEYS = new Set(["reportVersion", "generatedAt", "parser", "entries"]);
const ENTRY_KEYS = new Set([
  "sourceId", "collectionId", "declaredTitle", "detectedTitle", "editionId",
  "contentDigest", "manifestRevision", "status", "warnings", "units"
]);
const UNIT_KEYS = new Set([
  "unitId", "kind", "navigationLabel", "chapterOrdinal", "spinePosition"
]);
const UNIT_KINDS = new Set([
  "front-matter", "chapter", "interlude", "appendix", "illustration", "unnumbered", "other"
]);

function plainDataObject(value, allowedKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  return Object.keys(descriptors).every((key) =>
    allowedKeys.has(key) &&
    Object.hasOwn(descriptors[key], "value") &&
    descriptors[key].get === undefined &&
    descriptors[key].set === undefined
  );
}

function fail(code) {
  return Object.freeze({ valid: false, code });
}

export function validateIngestionReport(report) {
  if (!plainDataObject(report, REPORT_KEYS)) return fail("INVALID_REPORT_SHAPE");
  if (report.reportVersion !== 1 ||
      typeof report.generatedAt !== "string" ||
      !Number.isFinite(Date.parse(report.generatedAt)) ||
      !plainDataObject(report.parser, new Set(["name", "version"])) ||
      typeof report.parser.name !== "string" || !report.parser.name.trim() ||
      typeof report.parser.version !== "string" || !report.parser.version.trim() ||
      !Array.isArray(report.entries) || report.entries.length !== EXPECTED_PRIVATE_CATALOG.length) {
    return fail("INVALID_REPORT_METADATA");
  }

  const expected = new Map(EXPECTED_PRIVATE_CATALOG.map((entry) => [entry.sourceId, entry]));
  const seenSources = new Set();

  for (const entry of report.entries) {
    if (!plainDataObject(entry, ENTRY_KEYS)) return fail("INVALID_SOURCE_ENTRY");
    const catalog = expected.get(entry.sourceId);
    if (!catalog || seenSources.has(entry.sourceId)) return fail("UNKNOWN_OR_DUPLICATE_SOURCE");
    seenSources.add(entry.sourceId);

    if (entry.collectionId !== catalog.collectionId ||
        entry.declaredTitle !== catalog.declaredTitle ||
        !["declared", "available", "mismatch", "failed", "unverified"].includes(entry.status) ||
        !Array.isArray(entry.warnings) || !entry.warnings.every((w) =>
          typeof w === "string" && w.length > 0 && w.length <= 300) ||
        new Set(entry.warnings).size !== entry.warnings.length ||
        !Array.isArray(entry.units)) {
      return fail("SOURCE_CATALOG_MISMATCH");
    }

    if (entry.status === "available") {
      if (typeof entry.detectedTitle !== "string" || !entry.detectedTitle.trim() ||
          typeof entry.editionId !== "string" || !entry.editionId.trim() ||
          typeof entry.contentDigest !== "string" ||
          !/^sha256:[a-f0-9]{64}$/.test(entry.contentDigest) ||
          typeof entry.manifestRevision !== "string" || !entry.manifestRevision.trim() ||
          entry.units.length === 0) return fail("AVAILABLE_SOURCE_INCOMPLETE");
    }

    const unitIds = new Set();
    let previousSpinePosition = -1;
    for (const unit of entry.units) {
      if (!plainDataObject(unit, UNIT_KEYS) ||
          typeof unit.unitId !== "string" || !unit.unitId.trim() ||
          unitIds.has(unit.unitId) ||
          !UNIT_KINDS.has(unit.kind) ||
          !Number.isSafeInteger(unit.spinePosition) ||
          unit.spinePosition < 0 || unit.spinePosition <= previousSpinePosition ||
          !(unit.navigationLabel === undefined || unit.navigationLabel === null ||
            (typeof unit.navigationLabel === "string" && unit.navigationLabel.length <= 200)) ||
          !(unit.chapterOrdinal === undefined || unit.chapterOrdinal === null ||
            (Number.isSafeInteger(unit.chapterOrdinal) && unit.chapterOrdinal >= 1))) {
        return fail("INVALID_READING_UNIT");
      }
      unitIds.add(unit.unitId);
      previousSpinePosition = unit.spinePosition;
    }
  }

  return Object.freeze({
    valid: true,
    code: "OK",
    entryCount: seenSources.size,
    availableCount: report.entries.filter((entry) => entry.status === "available").length
  });
}
