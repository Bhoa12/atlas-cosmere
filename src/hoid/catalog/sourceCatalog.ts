/** Metadata-only bibliography supplied by the user. No EPUB contents are embedded. */
export type CatalogSource = Readonly<{
  id: string;
  title?: string;
  collection: "cosmere" | "roshar";
  titleStatus: "user-supplied" | "unresolved";
  contentAccess: "not-verified";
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

export const sourceCatalog: readonly CatalogSource[] = Object.freeze([
  ...cosmereTitles.map((title, index) => Object.freeze({
    id: `cosmere-${String(index + 1).padStart(2, "0")}`,
    title,
    collection: "cosmere" as const,
    titleStatus: "user-supplied" as const,
    contentAccess: "not-verified" as const,
  })),
  ...Array.from({ length: 5 }, (_, index) => Object.freeze({
    id: `roshar-main-${String(index + 1).padStart(2, "0")}`,
    collection: "roshar" as const,
    titleStatus: "unresolved" as const,
    contentAccess: "not-verified" as const,
  })),
  Object.freeze({
    id: "roshar-danzante-del-filo",
    title: "Danzante del Filo",
    collection: "roshar" as const,
    titleStatus: "user-supplied" as const,
    contentAccess: "not-verified" as const,
  }),
  Object.freeze({
    id: "roshar-esquirla-del-amanecer",
    title: "Esquirla del amanecer",
    collection: "roshar" as const,
    titleStatus: "user-supplied" as const,
    contentAccess: "not-verified" as const,
  }),
]);

/** Exact title matching only; unresolved titles are deliberately not searchable. */
export function findCatalogTitle(title: string): CatalogSource | undefined {
  const normalized = title.trim().toLocaleLowerCase("es");
  if (!normalized) return undefined;
  return sourceCatalog.find(entry =>
    entry.title?.toLocaleLowerCase("es") === normalized
  );
}
