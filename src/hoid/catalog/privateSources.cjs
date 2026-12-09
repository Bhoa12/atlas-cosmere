/**
 * User-declared private Cosmere/Roshar source inventory.
 * Metadata only: this does not assert local file access or content verification.
 */
const DECLARED = "declared";
const ALLOWED_KEYS = new Set(["id", "title", "container", "status"]);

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
  ["yumi", "Yumi y el pintor de pesadillas", "cosmere.epub"],
  ["sunlit-man", "El Hombre Iluminado", "cosmere.epub"],
  ["dark-embers-isles", "Islas de la ascuaoscura", "cosmere.epub"],
  ["arcanum-unbounded", "Arcanum ilimitado", "cosmere.epub"],
  ...Array.from({ length: 5 }, (_, i) => [
    `stormlight-main-${i + 1}`, null,
    "Roshar EPUB (novela principal; título pendiente de inspección)"
  ]),
  ["edgedancer", "Danzante del Filo", "Roshar EPUB"],
  ["dawnshard", "Esquirla del amanecer", "Roshar EPUB"]
].map(([id, title, container]) => Object.freeze({
  id, title, container, status: DECLARED
}));

function listDeclaredSources() {
  return sources.map(source => ({ ...source }));
}

function readPlainRecord(value) {
  if (!value || typeof value !== "object") return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some(key => typeof key !== "string" || !ALLOWED_KEYS.has(key))) return null;

  const record = Object.create(null);
  for (const key of keys) {
    const descriptor = descriptors[key];
    if (!Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.get || descriptor.set) return null;
    record[key] = descriptor.value;
  }
  return record;
}

function validateSourceCatalog(entries) {
  try {
    if (!Array.isArray(entries) || Object.getPrototypeOf(entries) !== Array.prototype) {
      return { valid: false, code: "not_plain_array" };
    }
    const descriptors = Object.getOwnPropertyDescriptors(entries);
    const keys = Reflect.ownKeys(descriptors);
    if (keys.some(key => typeof key !== "string" ||
        (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))) {
      return { valid: false, code: "unexpected_array_property" };
    }

    const ids = new Set();
    for (let i = 0; i < entries.length; i++) {
      const descriptor = descriptors[String(i)];
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.get || descriptor.set) {
        return { valid: false, code: "invalid_entry_descriptor" };
      }
      const entry = readPlainRecord(descriptor.value);
      if (!entry || Object.keys(entry).length !== 4 ||
          typeof entry.id !== "string" || !entry.id.trim() ||
          !(entry.title === null || (typeof entry.title === "string" && entry.title.trim())) ||
          typeof entry.container !== "string" || !entry.container.trim() ||
          entry.status !== DECLARED) {
        return { valid: false, code: "invalid_entry" };
      }
      if (ids.has(entry.id)) return { valid: false, code: "duplicate_id" };
      ids.add(entry.id);
    }
    return { valid: true, count: entries.length };
  } catch {
    return { valid: false, code: "uninspectable_input" };
  }
}

module.exports = { DECLARED, listDeclaredSources, validateSourceCatalog };
