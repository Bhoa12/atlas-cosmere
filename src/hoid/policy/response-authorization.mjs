const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = o => o !== null && typeof o === "object" && (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
const exact = (o, keys) => plain(o) && Reflect.ownKeys(o).every(k => typeof k === "string" && keys.includes(k)) && keys.every(k => own(o, k));
function denseArray(value, max, label) {
  if (!Array.isArray(value) || value.length > max) throw new TypeError(label + "_invalid");
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !own(d, "value")) throw new TypeError(label + "_sparse_or_accessor");
  }
  if (Reflect.ownKeys(value).some(k => k !== "length" && (!/^(0|[1-9][0-9]*)$/.test(String(k)) || Number(k) >= value.length))) {
    throw new TypeError(label + "_extra_properties");
  }
  return value;
}

/**
 * Fail-closed orchestration boundary. Adapters are injected; no model or vendor SDK
 * is imported here. The caller must supply immutable, version-bound progress context.
 */
export function authorizeResponse(input, adapters) {
  try {
    if (!exact(input, ["evidenceIds", "progress"]) || !plain(input.progress)) return deny("invalid_request");
    const ids = denseArray(input.evidenceIds, 1000, "evidence_ids");
    if (ids.length === 0 || ids.some(id => typeof id !== "string" || !id.trim())) return deny("empty_or_invalid_evidence");
    if (!plain(adapters) || typeof adapters.resolveEvidence !== "function" ||
        typeof adapters.dependenciesFor !== "function" || typeof adapters.authorizeFrontier !== "function") {
      return deny("invalid_adapters");
    }
    const queue = [...ids], seen = new Set(), authorized = [];
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      if (seen.size >= 1000) return deny("dependency_limit_exceeded");
      const evidence = adapters.resolveEvidence(id);
      if (!exact(evidence, ["id", "workId", "editionId", "indexRevision", "unitId"]) ||
          evidence.id !== id || [evidence.workId, evidence.editionId, evidence.indexRevision, evidence.unitId]
            .some(v => typeof v !== "string" || !v.trim())) return deny("evidence_unavailable_or_invalid");
      const frontier = adapters.authorizeFrontier(evidence, input.progress);
      if (!plain(frontier) || frontier.allowed !== true) return deny("reading_frontier_denied");
      const deps = denseArray(adapters.dependenciesFor(evidence), 1000, "dependencies");
      for (const dep of deps) {
        if (typeof dep !== "string" || !dep.trim()) return deny("invalid_dependency");
        if (!seen.has(dep)) queue.push(dep);
      }
      seen.add(id);
      authorized.push(id);
    }
    return Object.freeze({ allowed: true, reason: "all_evidence_and_dependencies_authorized",
      evidenceIds: Object.freeze(authorized) });
  } catch {
    return deny("authorization_error");
  }
}
function deny(reason) {
  return Object.freeze({ allowed: false, reason, evidenceIds: Object.freeze([]) });
}
