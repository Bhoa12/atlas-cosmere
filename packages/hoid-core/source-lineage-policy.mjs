const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => {
  if (!isRecord(value)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value") ? descriptor.value : undefined;
};
const deny = (reason, path = []) => Object.freeze({ allowed: false, reason, lineage: Object.freeze([...path]) });

/** Metadata-only, fail-closed transitive source lineage policy. */
export function evaluateSourceLineage(sourceId, registry) {
  if (typeof sourceId !== "string" || !sourceId.trim() || !isRecord(registry)) return deny("invalid-input");
  const visiting = new Set();
  const visited = new Set();
  const ordered = [];
  function visit(id) {
    if (visiting.has(id)) return { ok: false, reason: "lineage-cycle" };
    if (visited.has(id)) return { ok: true };
    const source = own(registry, id);
    if (!isRecord(source)) return { ok: false, reason: "unknown-ancestor" };
    const disposition = own(source, "disposition");
    if (disposition === "quarantined") return { ok: false, reason: "ancestor-quarantined" };
    if (disposition !== "approved") return { ok: false, reason: "source-not-approved" };
    const parents = own(source, "derivedFrom");
    if (!Array.isArray(parents)) return { ok: false, reason: "invalid-lineage" };
    visiting.add(id);
    for (const parentId of parents) {
      if (typeof parentId !== "string" || !parentId.trim()) return { ok: false, reason: "invalid-lineage" };
      const result = visit(parentId);
      if (!result.ok) return result;
    }
    visiting.delete(id);
    visited.add(id);
    ordered.push(id);
    return { ok: true };
  }
  const result = visit(sourceId);
  if (!result.ok) return deny(result.reason, ordered);
  return Object.freeze({ allowed: true, reason: "lineage-approved", lineage: Object.freeze(ordered) });
}
