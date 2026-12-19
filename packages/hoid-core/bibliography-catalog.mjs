const ALLOWED_KINDS = new Set(["novel", "novella", "anthology"]);
const ALLOWED_COLLECTIONS = new Set(["cosmere", "roshar"]);
const ALLOWED_STATUS = new Set(["declared_not_imported", "metadata_verified"]);

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) return undefined;
  return descriptor.value;
}

function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Validate a metadata-only private bibliography manifest.
 * This deliberately does not infer chapter counts, reading order, plot facts,
 * file availability, or source verification from a title/index declaration.
 */
export function validateBibliographyCatalog(input) {
  if (!Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype) {
    return Object.freeze({ ok: false, code: "invalid_catalog" });
  }
  if (input.length === 0 || input.length > 100) {
    return Object.freeze({ ok: false, code: "invalid_catalog_size" });
  }

  const seen = new Set();
  const works = [];
  for (let index = 0; index < input.length; index += 1) {
    const itemDescriptor = Object.getOwnPropertyDescriptor(input, String(index));
    if (!itemDescriptor || !Object.hasOwn(itemDescriptor, "value")) {
      return Object.freeze({ ok: false, code: "invalid_catalog_entry" });
    }
    const item = itemDescriptor.value;
    if (!isPlainRecord(item)) return Object.freeze({ ok: false, code: "invalid_catalog_entry" });

    const id = ownData(item, "id");
    const title = ownData(item, "title");
    const collection = ownData(item, "collection");
    const kind = ownData(item, "kind");
    const sourceStatus = ownData(item, "sourceStatus");

    if ([id, title, collection, kind, sourceStatus].some(value => typeof value !== "string" || value.trim() === "")) {
      return Object.freeze({ ok: false, code: "invalid_catalog_fields" });
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || seen.has(id)) {
      return Object.freeze({ ok: false, code: "invalid_or_duplicate_work_id" });
    }
    if (!ALLOWED_KINDS.has(kind) || !ALLOWED_COLLECTIONS.has(collection) || !ALLOWED_STATUS.has(sourceStatus)) {
      return Object.freeze({ ok: false, code: "unsupported_catalog_value" });
    }
    seen.add(id);
    works.push(Object.freeze({ id, title, collection, kind, sourceStatus }));
  }
  return Object.freeze({ ok: true, works: Object.freeze(works) });
}
