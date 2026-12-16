import { validatePrivateSourceCatalog } from "./private-source-catalog.mjs";

const inventory = {
  "catalogId": "user-declared-private-epub-inventory",
  "revision": "declared-inventory-v1",
  "sources": [
    {
      "sourceId": "the-final-empire",
      "collectionId": "cosmere-epub",
      "title": "El Imperio Final",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-well-of-ascension",
      "collectionId": "cosmere-epub",
      "title": "El Pozo de la Ascensión",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-hero-of-ages",
      "collectionId": "cosmere-epub",
      "title": "El Héroe de las Eras",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-alloy-of-law",
      "collectionId": "cosmere-epub",
      "title": "Aleación de ley",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "shadows-of-self",
      "collectionId": "cosmere-epub",
      "title": "Sombras de identidad",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-bands-of-mourning",
      "collectionId": "cosmere-epub",
      "title": "Brazales de Duelo",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-lost-metal",
      "collectionId": "cosmere-epub",
      "title": "El metal perdido",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "warbreaker",
      "collectionId": "cosmere-epub",
      "title": "El aliento de los dioses",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "elantris",
      "collectionId": "cosmere-epub",
      "title": "Elantris",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "white-sand-vol-1",
      "collectionId": "cosmere-epub",
      "title": "Arena blanca vol. 1",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "white-sand-vol-2",
      "collectionId": "cosmere-epub",
      "title": "Arena blanca vol. 2",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "white-sand-vol-3",
      "collectionId": "cosmere-epub",
      "title": "Arena blanca vol. 3",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "tress-of-the-emerald-sea",
      "collectionId": "cosmere-epub",
      "title": "Trenza del mar Esmeralda",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "yumi-and-the-nightmare-painter",
      "collectionId": "cosmere-epub",
      "title": "Yumi y el pintor de pesadillas",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "the-sunlit-man",
      "collectionId": "cosmere-epub",
      "title": "El Hombre Iluminado",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "isles-of-the-emberdark",
      "collectionId": "cosmere-epub",
      "title": "Islas de la ascuaoscura",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "arcanum-unbounded",
      "collectionId": "cosmere-epub",
      "title": "Arcanum ilimitado",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "stormlight-main-01",
      "collectionId": "roshar-epub",
      "title": null,
      "titleStatus": "unverified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "stormlight-main-02",
      "collectionId": "roshar-epub",
      "title": null,
      "titleStatus": "unverified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "stormlight-main-03",
      "collectionId": "roshar-epub",
      "title": null,
      "titleStatus": "unverified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "stormlight-main-04",
      "collectionId": "roshar-epub",
      "title": null,
      "titleStatus": "unverified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "stormlight-main-05",
      "collectionId": "roshar-epub",
      "title": null,
      "titleStatus": "unverified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "edgedancer",
      "collectionId": "roshar-epub",
      "title": "Danzante del Filo",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    },
    {
      "sourceId": "dawnshard",
      "collectionId": "roshar-epub",
      "title": "Esquirla del amanecer",
      "titleStatus": "verified",
      "format": "epub",
      "ingestionStatus": "declared",
      "contentAvailable": false
    }
  ]
};

const result = validatePrivateSourceCatalog(inventory);
if (!result.ok) throw new Error(`Invalid bundled private source inventory: ${result.code}`);

export const PRIVATE_SOURCE_CATALOG = result.value;
