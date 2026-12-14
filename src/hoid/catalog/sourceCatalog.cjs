'use strict';

const COSMERE_WORKS = Object.freeze([
  ['final_empire', 'El Imperio Final'],
  ['well_of_ascension', 'El Pozo de la Ascensión'],
  ['hero_of_ages', 'El Héroe de las Eras'],
  ['alloy_of_law', 'Aleación de ley'],
  ['shadows_of_self', 'Sombras de identidad'],
  ['bands_of_mourning', 'Brazales de Duelo'],
  ['lost_metal', 'El metal perdido'],
  ['warbreaker', 'El aliento de los dioses'],
  ['elantris', 'Elantris'],
  ['white_sand_1', 'Arena blanca vol. 1'],
  ['white_sand_2', 'Arena blanca vol. 2'],
  ['white_sand_3', 'Arena blanca vol. 3'],
  ['tress', 'Trenza del mar Esmeralda'],
  [' yumi', 'Yumi y el pintor de pesadillas'],
  ['sunlit_man', 'El Hombre Iluminado'],
  ['darkside_isles', 'Islas de la ascuaoscura'],
  ['arcanum_unbounded', 'Arcanum ilimitado']
].map(([id, title]) => Object.freeze({ id: id.trim(), title, collection: 'cosmere-epub', sourceKind: 'private-epub', metadataStatus: 'declared-index' })));

const ROSHAR_SOURCES = Object.freeze([
  Object.freeze({ id: 'roshar_main_novels', title: 'Cinco novelas principales de Roshar', collection: 'roshar-epubs', sourceKind: 'private-epub', metadataStatus: 'declared-index', declaredMemberCount: 5 }),
  Object.freeze({ id: 'edgedancer', title: 'Danzante del Filo', collection: 'roshar-epubs', sourceKind: 'private-epub', metadataStatus: 'declared-index' }),
  Object.freeze({ id: 'dawnshard', title: 'Esquirla del amanecer', collection: 'roshar-epubs', sourceKind: 'private-epub', metadataStatus: 'declared-index' })
]);

function createSourceCatalog({ cosmereWorks = COSMERE_WORKS, rosharSources = ROSHAR_SOURCES } = {}) {
  if (!Array.isArray(cosmereWorks) || !Array.isArray(rosharSources)) throw new TypeError('Catalog collections must be arrays');
  const entries = [...cosmereWorks, ...rosharSources];
  const ids = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !/^[a-z0-9_]+$/.test(entry.id) ||
        typeof entry.title !== 'string' || !entry.title.trim() ||
        typeof entry.collection !== 'string' || !entry.collection.trim() ||
        entry.sourceKind !== 'private-epub' || entry.metadataStatus !== 'declared-index') {
      throw new TypeError('Invalid source catalog entry');
    }
    if (ids.has(entry.id)) throw new TypeError('Duplicate source ID');
    ids.add(entry.id);
    if (entry.declaredMemberCount !== undefined &&
        (!Number.isSafeInteger(entry.declaredMemberCount) || entry.declaredMemberCount < 1)) {
      throw new TypeError('Invalid declared member count');
    }
  }
  return Object.freeze(entries.map(entry => Object.freeze({ ...entry })));
}

const DEFAULT_SOURCE_CATALOG = createSourceCatalog();

module.exports = { COSMERE_WORKS, ROSHAR_SOURCES, DEFAULT_SOURCE_CATALOG, createSourceCatalog };
