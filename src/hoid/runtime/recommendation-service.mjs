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

const PORT_NAMES = Object.freeze([
  "authenticateSession",
  "getAuthenticatedProgress",
  "loadApprovedReadingOrderProfile",
  "loadRecommendationCatalog",
]);

/**
 * Compose the use case with trusted server-side adapters. The returned handler
 * accepts request data only; adapters are captured here and can never be
 * supplied or replaced by an HTTP caller, client, or model provider.
 */
export function createHoidRecommendationService(trustedPorts) {
  const ports = record(trustedPorts, PORT_NAMES);
  if (!ports || PORT_NAMES.some(name => typeof ports[name] !== "function")) {
    return async () => deny("MISSING_RUNTIME_PORT");
  }

  return async function runHoidRecommendationQuery(args) {
    try {
      const request = record(args, ["sessionHandle"], ["sessionHandle", "maxResults"]);
      if (!request || typeof request.sessionHandle !== "string" ||
          request.sessionHandle.length < 1 || request.sessionHandle.length > 4096) return deny("INVALID_REQUEST");
      if (request.maxResults !== undefined &&
          (!Number.isSafeInteger(request.maxResults) || request.maxResults < 1 || request.maxResults > 20))
        return deny("INVALID_REQUEST");

      const principalRaw = await ports.authenticateSession({ sessionHandle: request.sessionHandle });
      const principal = record(principalRaw, ["principalId"]);
      if (!principal || typeof principal.principalId !== "string" || !ID.test(principal.principalId))
        return deny("UNAUTHENTICATED_SESSION");

      const [progressRaw, profileRaw] = await Promise.all([
        ports.getAuthenticatedProgress({ principalId: principal.principalId }),
        ports.loadApprovedReadingOrderProfile({ principalId: principal.principalId }),
      ]);
      const progressEnvelope = record(progressRaw, ["revision", "byWork"]);
      const byWork = progressEnvelope && map(progressEnvelope.byWork);
      const profile = record(profileRaw, ["profileId", "revision", "rankByWork"]);
      const ranks = profile && map(profile.rankByWork);
      if (!progressEnvelope || typeof progressEnvelope.revision !== "string" || !ID.test(progressEnvelope.revision) ||
          !byWork || !profile || typeof profile.profileId !== "string" || !ID.test(profile.profileId) ||
          typeof profile.revision !== "string" || !ID.test(profile.revision) || !ranks)
        return deny("UNTRUSTED_READER_OR_PROFILE_STATE");

      const catalogRaw = await ports.loadRecommendationCatalog({
        profileId: profile.profileId, profileRevision: profile.revision,
      });
      const catalog = array(catalogRaw, 1000, 0);
      if (!catalog) return deny("INVALID_RECOMMENDATION_CATALOG");

      const candidates = [];
      for (const raw of catalog) {
        const item = record(raw, ["workId", "editionId", "title", "status", "prerequisites"]);
        if (!item || typeof item.workId !== "string" || !ID.test(item.workId) ||
            typeof item.editionId !== "string" || !ID.test(item.editionId) ||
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

      // Re-read the progress frontier after all asynchronous work. A result
      // computed against an obsolete reader snapshot must never be published.
      const latestProgressRaw = await ports.getAuthenticatedProgress({ principalId: principal.principalId });
      const latestProgress = record(latestProgressRaw, ["revision", "byWork"]);
      if (!latestProgress || typeof latestProgress.revision !== "string" ||
          latestProgress.revision !== progressEnvelope.revision || !map(latestProgress.byWork))
        return deny("PROGRESS_CHANGED_DURING_REQUEST");

      const latestProfileRaw = await ports.loadApprovedReadingOrderProfile({ principalId: principal.principalId });
      const latestProfile = record(latestProfileRaw, ["profileId", "revision", "rankByWork"]);
      if (!latestProfile || latestProfile.profileId !== profile.profileId ||
          latestProfile.revision !== profile.revision || !map(latestProfile.rankByWork))
        return deny("PROFILE_CHANGED_DURING_REQUEST");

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
  };
}
