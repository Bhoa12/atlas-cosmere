/**
 * Bibliographic inventory supplied by the user.
 * This is metadata only: it does not assert that EPUB bytes or passages are available.
 * Never use catalog membership as evidence for a factual answer.
 */
export type CatalogSource = Readonly<{
  id: string;
  title: string;
  collection: "cosmere" | "roshar";
  sourceAsset: "cosmere.epub" | "roshar-private-epubs";
  access: "catalog-only";
  contentIndexed: false;
}>;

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
  "Arcanum ilimitado",
] as const;

const cosmereSources: readonly CatalogSource[] = cosmereTitles.map((title, index) => ({
  id: `cosmere-${String(index + 1).padStart(2, "0")}`,
  title,
  collection: "cosmere",
  sourceAsset: "cosmere.epub",
  access: "catalog-only",
  contentIndexed: false,
}));

// The user identified five principal Roshar novels but did not supply their titles
// in the inventory request. Keep them explicitly unnamed rather than guessing.
const rosharMainSources: readonly CatalogSource[] = Array.from({ length: 5 }, (_, index) => ({
  id: `roshar-main-${index + 1}`,
  title: `Novela principal de Roshar ${index + 1} (título pendiente de verificar)`,
  collection: "roshar",
  sourceAsset: "roshar-private-epubs",
  access: "catalog-only",
  contentIndexed: false,
}));

const rosharSupplementarySources: readonly CatalogSource[] = [
  {
    id: "roshar-danzante-del-filo",
    title: "Danzante del Filo",
    collection: "roshar",
    sourceAsset: "roshar-private-epubs",
    access: "catalog-only",
    contentIndexed: false,
  },
  {
    id: "roshar-esquirla-del-amanecer",
    title: "Esquirla del amanecer",
    collection: "roshar",
    sourceAsset: "roshar-private-epubs",
    access: "catalog-only",
    contentIndexed: false,
  },
];

export const HOID_SOURCE_CATALOG: readonly CatalogSource[] = [
  ...cosmereSources,
  ...rosharMainSources,
  ...rosharSupplementarySources,
];

export function findCatalogSources(query: string): readonly CatalogSource[] {
  const normalized = query.trim().toLocaleLowerCase("es");
  if (!normalized) return [];
  return HOID_SOURCE_CATALOG.filter(source =>
    source.title.toLocaleLowerCase("es").includes(normalized)
    || source.id.toLocaleLowerCase("es").includes(normalized),
  );
}
