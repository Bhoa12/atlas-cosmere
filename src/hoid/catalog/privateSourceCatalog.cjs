'use strict';

// User-declared bibliography only. No EPUB bytes, passages, or inferred chapter data.
const COSMERE_WORKS = Object.freeze([
  ['mistborn-the-final-empire', 'El Imperio Final'],
  ['mistborn-the-well-of-ascension', 'El Pozo de la Ascensión'],
  ['mistborn-the-hero-of-ages', 'El Héroe de las Eras'],
  ['mistborn-alloy-of-law', 'Aleación de ley'],
  ['mistborn-shadows-of-self', 'Sombras de identidad'],
  ['mistborn-bands-of-mourning', 'Brazales de Duelo'],
  ['mistborn-the-lost-metal', 'El metal perdido'],
  ['warbreaker', 'El aliento de los dioses'],
  ['elantris', 'Elantris'],
  ['white-sand-volume-1', 'Arena blanca vol. 1'],
  ['white-sand-volume-2', 'Arena blanca vol. 2'],
  ['white-sand-volume-3', 'Arena blanca vol. 3'],
  ['tress-of-the-emerald-sea', 'Trenza del mar Esmeralda'],
  ['yumi-and-the-nightmare-painter', 'Yumi y el pintor de pesadillas'],
  ['the-sunlit-man', 'El Hombre Iluminado'],
  ['isles-of-the-embers-dark', 'Islas de la ascuaoscura'],
  ['arcanum-unbounded', 'Arcanum ilimitado']
].map(([id, title]) => Object.freeze({ id, title, sourceId: 'cosmere-epub', status: 'declared' })));

const ROSHAR_COMPANION_WORKS = Object.freeze([
  Object.freeze({ id: 'edgedancer', title: 'Danzante del Filo', sourceId: 'roshar-epub', status: 'declared' }),
  Object.freeze({ id: 'dawnshard', title: 'Esquirla del amanecer', sourceId: 'roshar-epub', status: 'declared' })
]);

const SOURCES = Object.freeze([
  Object.freeze({ id: 'cosmere-epub', label: 'cosmere.epub', declaredWorkCount: 17, status: 'declared', contentIndexed: false }),
  Object.freeze({ id: 'roshar-epub', label: 'EPUBs de Roshar', declaredMainNovelCount: 5, status: 'declared', contentIndexed: false })
]);

function getDeclaredBibliography() {
  return Object.freeze({
    schemaVersion: 1,
    sources: SOURCES,
    works: Object.freeze([...COSMERE_WORKS, ...ROSHAR_COMPANION_WORKS])
  });
}

function getWorkById(workId) {
  if (typeof workId !== 'string' || !workId.trim()) return null;
  return getDeclaredBibliography().works.find(work => work.id === workId) || null;
}

module.exports = { getDeclaredBibliography, getWorkById };
