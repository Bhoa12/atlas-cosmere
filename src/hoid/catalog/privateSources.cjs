/**
 * User-declared private Cosmere/Roshar source inventory.
 * This is metadata only; it does not assert local file access or content verification.
 */
const DECLARED = "declared";

const sources = [
  ["mistborn-final-empire", "El Imperio Final", "cosmere.epub"],
  ["mistborn-well-ascension", "El Pozo de la Ascensión", "cosmere.epub"],
  ["mistborn-hero-ages", "El Héroe de las Eras", "cosmere.epub"],
  ["mistborn-alloy-law", "Aleación de ley", "cosmere.epub"],
  ["mistborn-shadows-identity", "Sombras de identidad", "cosmere.epub"],
  ["mistborn-bands-mourning", "Brazales de Duelo", "cosmere.epub"],
  ["mistborn-lost-metal", "El metal perdido", "cosmere.epub"],
  ["warbreaker", "El aliento de los dioses", "cosmere.epub"],
  ["elantris", "Elantris", "cosmere.epub"],
  ["white-sand-vol-1", "Arena blanca vol. 1", "cosmere.epub"],
  ["white-sand-vol-2", "Arena blanca vol. 2", "cosmere.epub"],
  ["white-sand-vol-3", "Arena blanca vol. 3", "cosmere.epub"],
  ["tress", "Trenza del mar Esmeralda", "cosmere.epub"],
  [" yumi", "Yumi y el pintor de pesadillas", "cosmere.epub"],
  ["sunlit-man", "El Hombre Iluminado", "cosmere.epub"],
  ["dark-embers-isles", "Islas de la ascuaoscura", "cosmere.epub"],
  ["arcanum-unbounded", "Arcanum ilimitado", "cosmere.epub"],
  ...Array.from({ length: 5 }, (_, i) => [
    `stormlight-main-${i + 1}`,
    null,
    "Roshar EPUB (novela principal; título pendiente de inspección)"
  ]),
  ["edgedancer", "Danzante del Filo", "Roshar EPUB"],
  ["dawnshard", "Esquirla del amanecer", "Roshar EPUB"]
].map(([id, title, container]) => Object.freeze({
  id: id.trim(),
  title,
  container,
  status: DECLARED
}));

function listDeclaredSources() {
  return sources.map(source => ({ ...source }));
}

function validateSourceCatalog(entries) {
  if (!Array.isArray(entries)) return { valid: false, code: "not_array" };
  const ids = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" ||
        typeof entry.id !== "string" || !entry.id.trim() ||
        !(entry.title === null || typeof entry.title === "string") ||
        typeof entry.container !== "string" || !entry.container.trim() ||
        entry.status !== DECLARED) {
      return { valid: false, code: "invalid_entry" };
    }
    if (ids.has(entry.id)) return { valid: false, code: "duplicate_id" };
    ids.add(entry.id);
  }
  return { valid: true, count: entries.length };
}

module.exports = { DECLARED, listDeclaredSources, validateSourceCatalog };
