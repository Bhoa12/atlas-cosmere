const MODES = new Set(["in_book", "cross_work", "external_cosmere", "reading_recommendation"]);
const SPOILER_SCOPES = new Set(["catalogue_frontier", "catalogue_complete", "all_cosmere"]);
const KEYS = ["mode", "workId", "editionId", "frontier", "progressRevision", "planId", "spoilerScope", "catalogueRevision"];

function snapshot(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(descriptors);
    if (keys.length !== KEYS.length || keys.some(k => typeof k !== "string" || !KEYS.includes(k))) return null;
    const result = Object.create(null);
    for (const key of KEYS) {
      const descriptor = descriptors[key];
      if (!descriptor || !Object.hasOwn(descriptor, "value") || descriptor.get || descriptor.set) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

const nonEmpty = value => typeof value === "string" && value.trim().length > 0 && value.length <= 256;
const absent = value => value === null;

/**
 * Resolve an explicit user intent into a closed retrieval-channel allowlist.
 * This policy never falls back between chapter evidence and external sources.
 * The caller must still apply source admission, spoiler-scope and publication gates.
 */
export function resolveAnswerMode(rawRequest) {
  const request = snapshot(rawRequest);
  if (!request || !MODES.has(request.mode)) return Object.freeze({ decision: "deny", code: "INVALID_ANSWER_MODE" });

  if (request.mode === "in_book") {
    if (!nonEmpty(request.workId) || !nonEmpty(request.editionId) ||
        !Number.isSafeInteger(request.frontier) || request.frontier < 0 ||
        !nonEmpty(request.progressRevision) || !absent(request.planId) ||
        !absent(request.spoilerScope) || !absent(request.catalogueRevision)) {
      return Object.freeze({ decision: "deny", code: "INVALID_IN_BOOK_SCOPE" });
    }
    return Object.freeze({
      decision: "allow", mode: "in_book",
      retrievalChannels: Object.freeze(["chapter_evidence"]),
      workId: request.workId, editionId: request.editionId,
      frontier: request.frontier, progressRevision: request.progressRevision,
      spoilerScope: "reader_frontier", allowFallback: false
    });
  }

  if (request.mode === "cross_work") {
    if (!nonEmpty(request.planId) || !nonEmpty(request.progressRevision) ||
        !absent(request.workId) || !absent(request.editionId) ||
        !absent(request.frontier) || !absent(request.spoilerScope) ||
        !absent(request.catalogueRevision)) {
      return Object.freeze({ decision: "deny", code: "INVALID_CROSS_WORK_PLAN" });
    }
    return Object.freeze({
      decision: "allow", mode: "cross_work",
      retrievalChannels: Object.freeze(["chapter_evidence"]),
      serverOwnedPlanId: request.planId, progressRevision: request.progressRevision,
      allowFallback: false, requireEveryWorkFrontier: true
    });
  }

  if (request.mode === "external_cosmere") {
    if (!SPOILER_SCOPES.has(request.spoilerScope) || !nonEmpty(request.catalogueRevision) ||
        !absent(request.workId) || !absent(request.editionId) ||
        !absent(request.frontier) || !absent(request.progressRevision) || !absent(request.planId)) {
      return Object.freeze({ decision: "deny", code: "EXPLICIT_EXTERNAL_SPOILER_SCOPE_REQUIRED" });
    }
    return Object.freeze({
      decision: "allow", mode: "external_cosmere",
      retrievalChannels: Object.freeze(["external_context"]),
      spoilerScope: request.spoilerScope, catalogueRevision: request.catalogueRevision,
      requiresSpoilerReview: true, labelAsExternal: true, allowFallback: false
    });
  }

  if (!nonEmpty(request.progressRevision) || !nonEmpty(request.catalogueRevision) ||
      !absent(request.workId) || !absent(request.editionId) ||
      !absent(request.frontier) || !absent(request.planId) || !absent(request.spoilerScope)) {
    return Object.freeze({ decision: "deny", code: "INVALID_RECOMMENDATION_SCOPE" });
  }
  return Object.freeze({
    decision: "allow", mode: "reading_recommendation",
    retrievalChannels: Object.freeze(["catalogue_metadata", "reading_graph_metadata"]),
    progressRevision: request.progressRevision, catalogueRevision: request.catalogueRevision,
    narrativeEvidenceAllowed: false, allowFallback: false
  });
}
