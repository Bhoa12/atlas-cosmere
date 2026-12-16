const ID = /^[a-z0-9][a-z0-9._:-]{0,127}$/;
const FORMATS = new Set(["epub"]);
const STATUSES = new Set(["declared", "metadata_verified", "ingested"]);
const TITLE_STATUSES = new Set(["verified", "unverified"]);

function plainRecord(value, allowed) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some(k => typeof k !== "string" || !allowed.includes(k))) return null;
  for (const key of keys) {
    const d = descriptors[key];
    if (!Object.hasOwn(d, "value") || d.get || d.set || !d.enumerable) return null;
  }
  return Object.fromEntries(keys.map(k => [k, descriptors[k].value]));
}

const fail = code => Object.freeze({ ok: false, code });

/**
 * Validate a metadata-only inventory. This contract never accepts book text,
 * excerpts, chapter summaries, embeddings, or filesystem paths.
 */
export function validatePrivateSourceCatalog(input) {
  const root = plainRecord(input, ["catalogId", "revision", "sources"]);
  if (!root) return fail("INVALID_CATALOG_RECORD");
  if (![root.catalogId, root.revision].every(v => typeof v === "string" && ID.test(v)))
    return fail("INVALID_CATALOG_ID");
  if (!Array.isArray(root.sources) || root.sources.length < 1 || root.sources.length > 100)
    return fail("INVALID_SOURCE_LIST");

  const seen = new Set();
  const sources = [];
  for (let i = 0; i < root.sources.length; i++) {
    if (!Object.hasOwn(root.sources, i)) return fail("SPARSE_SOURCE_LIST");
    const s = plainRecord(root.sources[i], [
      "sourceId", "collectionId", "title", "titleStatus", "format",
      "ingestionStatus", "contentAvailable"
    ]);
    if (!s || typeof s.sourceId !== "string" || !ID.test(s.sourceId) ||
        typeof s.collectionId !== "string" || !ID.test(s.collectionId) ||
        !(s.title === null || (typeof s.title === "string" && s.title.length > 0 && s.title.length <= 160)) ||
        !TITLE_STATUSES.has(s.titleStatus) || !FORMATS.has(s.format) ||
        !STATUSES.has(s.ingestionStatus) || s.contentAvailable !== false ||
        (s.titleStatus === "verified" && typeof s.title !== "string") ||
        (s.titleStatus === "unverified" && s.title !== null) ||
        seen.has(s.sourceId)) return fail("INVALID_SOURCE_ENTRY");
    seen.add(s.sourceId);
    sources.push(Object.freeze({ ...s }));
  }

  return Object.freeze({ ok: true, value: Object.freeze({
    catalogId: root.catalogId,
    revision: root.revision,
    sources: Object.freeze(sources)
  }) });
}

export function listDeclaredSources(catalogResult, collectionId) {
  if (!catalogResult?.ok || !catalogResult.value) return fail("CATALOG_NOT_VALIDATED");
  if (typeof collectionId !== "string" || !ID.test(collectionId))
    return fail("INVALID_COLLECTION_ID");
  return Object.freeze({ ok: true, value: Object.freeze(
    catalogResult.value.sources.filter(s => s.collectionId === collectionId)
  ) });
}
