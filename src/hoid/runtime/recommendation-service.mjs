import { evaluateReadingRecommendations } from "../recommendations/recommend-reading.mjs";

const deny = (code) => Object.freeze({ status: "abstained", code, recommendations: Object.freeze([]) });
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function record(value, required, allowed = required) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(k => typeof k !== "string" || !allowed.includes(k)) || required.some(k => !keys.includes(k))) return null;
    const out = Object.create(null);
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !("value" in d) || !d.enumerable) return null;
      out[key] = d.value;
    }
    return out;
  } catch { return null; }
}

function map(value, max = 500) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length > max || keys.some(k => typeof k !== "string")) return null;
    const out = Object.create(null);
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !("value" in d) || !d.enumerable) return null;
      out[key] = d.value;
    }
    return out;
  } catch { return null; }
}

function array(value, max = 1000, min = 0) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const n = value.length;
    if (!Number.isSafeInteger(n) || n < min || n > max) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== n + 1 || keys.some(k => k !== "length" &&
      !(typeof k === "string" && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < n))) return null;
    const out = [];
    for (let i = 0; i < n; i++) {
      const d = Object.getOwnPropertyDescriptor(value, String(i));
      if (!d || !("value" in d) || !d.enumerable) return null;
      out.push(d.value);
    }
    return out;
  } catch { return null; }
}

/**
 * Server-side recommendation use case. Profile identity, ranks, catalog and
 * progress are loaded through trusted ports; the caller and any LLM cannot
 * supply or override them. The service returns metadata-only recommendations.
 */
export async function runHoidRecommendationQuery(args) {
  try {
    const request = record(args, ["sessionHandle", "ports"], ["sessionHandle", "ports", "maxResults"]);
    if (!request || typeof request.sessionHandle !== "string" ||
        request.sessionHandle.length < 1 || request.sessionHandle.length > 4096) return deny("INVALID_REQUEST");
    const names = ["authenticateSession", "getAuthenticatedProgress", "loadApprovedReadingOrderProfile", "loadRecommendationCatalog"];
    const ports = record(request.ports, names);
    if (!ports || names.some(n => typeof ports[n] !== "function")) return deny("MISSING_RUNTIME_PORT");

    const principalRaw = await ports.authenticateSession({ sessionHandle: request.sessionHandle });
    const principal = record(principalRaw, ["principalId"]);
    if (!principal || !ID.test(principal.principalId)) return deny("UNAUTHENTICATED_SESSION");

    const [progressRaw, profileRaw] = await Promise.all([
      ports.getAuthenticatedProgress({ principalId: principal.principalId }),
      ports.loadApprovedReadingOrderProfile({ principalId: principal.principalId }),
    ]);
    const progressEnvelope = record(progressRaw, ["revision", "byWork"]);
    const byWork = progressEnvelope && map(progressEnvelope.byWork);
    const profile = record(profileRaw, ["profileId", "revision", "rankByWork"]);
    const ranks = profile && map(profile.rankByWork);
    if (!progressEnvelope || !ID.test(progressEnvelope.revision) || !byWork ||
        !profile || !ID.test(profile.profileId) || !ID.test(profile.revision) || !ranks)
      return deny("UNTRUSTED_READER_OR_PROFILE_STATE");

    const catalogRaw = await ports.loadRecommendationCatalog({
      profileId: profile.profileId, profileRevision: profile.revision,
    });
    const catalog = array(catalogRaw, 1000, 0);
    if (!catalog) return deny("INVALID_RECOMMENDATION_CATALOG");

    const candidates = [];
    for (const raw of catalog) {
      const item = record(raw, ["workId", "editionId", "title", "status", "prerequisites"]);
      if (!item || !ID.test(item.workId) || !ID.test(item.editionId) ||
          typeof item.title !== "string" || typeof item.status !== "string") return deny("INVALID_CATALOG_ENTRY");
      if (!Object.hasOwn(ranks, item.workId)) continue;
      const rank = ranks[item.workId];
      if (!Number.isSafeInteger(rank) || rank < 1) return deny("INVALID_APPROVED_PROFILE_RANK");
      candidates.push({
        ...item,
        catalogRank: rank,
        profileId: profile.profileId,
        profileRevision: profile.revision,
      });
    }

    const result = evaluateReadingRecommendations({
      progressByWork: byWork,
      candidates,
      readingOrderProfile: { profileId: profile.profileId, revision: profile.revision },
      ...(request.maxResults === undefined ? {} : { maxResults: request.maxResults }),
    });
    if (!result.allowed) return deny(result.code);
    return Object.freeze({
      status: "ready",
      code: result.code,
      progressRevision: progressEnvelope.revision,
      profile: Object.freeze({ profileId: profile.profileId, revision: profile.revision }),
      recommendations: result.recommendations,
    });
  } catch {
    return deny("RUNTIME_FAILURE");
  }
}
