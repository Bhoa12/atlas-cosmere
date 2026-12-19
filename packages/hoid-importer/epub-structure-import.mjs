const ALLOWED_KINDS = new Set(["part", "chapter", "prologue", "epilogue", "interlude", "appendix", "frontmatter", "backmatter", "other"]);
const FORBIDDEN_CONTENT_KEYS = new Set(["text", "content", "body", "html", "xhtml", "plaintext", "paragraphs"]);
function fail(code) { return Object.freeze({ ok: false, code, units: Object.freeze([]) }); }

/** Normalize navigation metadata from a replaceable EPUB parser; never retain book text. */
export function normalizeEpubStructure(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("invalid_input");
  const { workId, editionId, sourceRef, units } = input;
  if (![workId, editionId, sourceRef].every(v => typeof v === "string" && v.trim())) return fail("missing_source_identity");
  if (!Array.isArray(units) || units.length === 0 || units.length > 2000) return fail("invalid_units");
  const ids = new Set(), normalized = [];
  for (const unit of units) {
    if (!unit || typeof unit !== "object" || Array.isArray(unit)) return fail("invalid_unit");
    if (Object.keys(unit).some(key => FORBIDDEN_CONTENT_KEYS.has(key.toLowerCase()))) return fail("content_payload_forbidden");
    const { id, title, kind = "other", order, parentId = null } = unit;
    if (typeof id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(id) || ids.has(id)) return fail("invalid_or_duplicate_id");
    if (typeof title !== "string" || !title.trim() || title.length > 240) return fail("invalid_title");
    if (!ALLOWED_KINDS.has(kind)) return fail("invalid_kind");
    if (!Number.isSafeInteger(order) || order < 0) return fail("invalid_order");
    if (parentId !== null && (typeof parentId !== "string" || parentId === id)) return fail("invalid_parent");
    ids.add(id); normalized.push({ id, title: title.trim(), kind, order, parentId });
  }
  for (const unit of normalized) if (unit.parentId !== null && !ids.has(unit.parentId)) return fail("unknown_parent");
  const orderKeys = new Set();
  for (const unit of normalized) { if (orderKeys.has(unit.order)) return fail("duplicate_order"); orderKeys.add(unit.order); }
  const byId = new Map(normalized.map(unit => [unit.id, unit]));
  for (const unit of normalized) {
    const seen = new Set([unit.id]); let parent = unit.parentId;
    while (parent !== null) { if (seen.has(parent)) return fail("parent_cycle"); seen.add(parent); parent = byId.get(parent).parentId; }
  }
  const result = normalized.sort((a,b) => a.order-b.order).map(unit => Object.freeze({ ...unit }));
  return Object.freeze({ ok: true, code: "metadata_only_structure_accepted", workId: workId.trim(), editionId: editionId.trim(), sourceRef: sourceRef.trim(), units: Object.freeze(result) });
}
