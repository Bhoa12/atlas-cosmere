const deny = (code) => Object.freeze({ allowed: false, code, recommendations: Object.freeze([]) });

function dataRecord(value, required, allowed = required) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some(k => typeof k !== "string" || !allowed.includes(k)) ||
      required.some(k => !keys.includes(k))) return null;
  const copy = Object.create(null);
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !("value" in d) || !d.enumerable) return null;
    copy[key] = d.value;
  }
  return copy;
}

function denseArray(value, max, min = 0) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
  const length = value.length;
  if (!Number.isSafeInteger(length) || length < min || length > max) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== length + 1 || keys.some(k =>
    k !== "length" && !(typeof k === "string" && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < length)
  )) return null;
  const out = [];
  for (let i = 0; i < length; i += 1) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !("value" in d) || !d.enumerable) return null;
    out.push(d.value);
  }
  return out;
}

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/**
 * Deterministic, provider-neutral eligibility gate for next-read recommendations.
 * It consumes catalog metadata only; it never reads narrative text or infers canon
 * order. catalogRank must come from an explicitly approved reading-order profile.
 */
export function evaluateReadingRecommendations(input) {
  try {
    return evaluateReadingRecommendationsUnsafe(input);
  } catch {
    return deny("UNTRUSTED_RECOMMENDATION_INPUT");
  }
}

function evaluateReadingRecommendationsUnsafe(input) {
  const root = dataRecord(input, ["progressByWork", "candidates", "readingOrderProfile"], ["progressByWork", "candidates", "readingOrderProfile", "maxResults"]);
  if (!root) return deny("INVALID_RECOMMENDATION_INPUT");
  const profile = dataRecord(root.readingOrderProfile, ["profileId", "revision"]);
  if (!profile || !ID.test(profile.profileId) || typeof profile.revision !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(profile.revision))
    return deny("INVALID_READING_ORDER_PROFILE");
  const maxResults = root.maxResults === undefined ? 5 : root.maxResults;
  if (!Number.isSafeInteger(maxResults) || maxResults < 1 || maxResults > 20)
    return deny("INVALID_RESULT_LIMIT");

  const progress = dataRecord(root.progressByWork, [], Reflect.ownKeys(root.progressByWork ?? {}).filter(k => typeof k === "string"));
  const candidates = denseArray(root.candidates, 500, 0);
  if (!progress || !candidates) return deny("INVALID_RECOMMENDATION_CONTEXT");

  const seen = new Set();
  const eligible = [];
  for (const raw of candidates) {
    const c = dataRecord(raw,
      ["workId", "editionId", "title", "catalogRank", "status", "prerequisites", "profileId", "profileRevision"],
      ["workId", "editionId", "title", "catalogRank", "status", "prerequisites", "profileId", "profileRevision"]);
    if (!c || !ID.test(c.workId) || !ID.test(c.editionId) ||
        c.profileId !== profile.profileId || c.profileRevision !== profile.revision ||
        typeof c.title !== "string" || !c.title.trim() || c.title.length > 200 ||
        !Number.isSafeInteger(c.catalogRank) || c.catalogRank < 1 ||
        c.status !== "available" || seen.has(c.workId)) return deny("INVALID_CATALOG_CANDIDATE");
    seen.add(c.workId);
    const prerequisites = denseArray(c.prerequisites, 100, 0);
    if (!prerequisites) return deny("INVALID_PREREQUISITES");
    const hasCurrent = Object.hasOwn(progress, c.workId);
    const current = hasCurrent ? dataRecord(progress[c.workId], ["editionId", "throughChapter"]) : null;
    if (hasCurrent && !current) continue; // Malformed progress is not evidence that the work is unread.
    if (current && (current.editionId !== c.editionId ||
        !Number.isSafeInteger(current.throughChapter) || current.throughChapter < 0))
      continue; // An edition mismatch is never silently treated as unread.
    if (current && current.throughChapter > 0) continue; // Do not recommend an already-started work.
    let ready = true;
    const prereqSeen = new Set();
    for (const rawPrereq of prerequisites) {
      const p = dataRecord(rawPrereq, ["workId", "editionId", "throughChapter"]);
      if (!p || !ID.test(p.workId) || !ID.test(p.editionId) ||
          !Number.isSafeInteger(p.throughChapter) || p.throughChapter < 1 ||
          prereqSeen.has(p.workId)) return deny("INVALID_PREREQUISITE");
      prereqSeen.add(p.workId);
      const state = Object.hasOwn(progress, p.workId) ? dataRecord(progress[p.workId], ["editionId", "throughChapter"]) : null;
      if (!state || state.editionId !== p.editionId ||
          !Number.isSafeInteger(state.throughChapter) || state.throughChapter < p.throughChapter) {
        ready = false;
        break;
      }
    }
    if (ready) eligible.push(Object.freeze({
      workId: c.workId,
      editionId: c.editionId,
      title: c.title,
      catalogRank: c.catalogRank,
      reasonCode: "PREREQUISITES_SATISFIED"
    }));
  }
  eligible.sort((a, b) => a.catalogRank - b.catalogRank || a.workId.localeCompare(b.workId));
  return Object.freeze({
    allowed: true,
    code: "RECOMMENDATIONS_EVALUATED",
    recommendations: Object.freeze(eligible.slice(0, maxResults))
  });
}
