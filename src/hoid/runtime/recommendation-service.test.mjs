import test from "node:test";
import assert from "node:assert/strict";
import { runHoidRecommendationQuery } from "./recommendation-service.mjs";

function ports(overrides = {}) {
  return {
    authenticateSession: async () => ({ principalId: "reader-1" }),
    getAuthenticatedProgress: async () => ({ revision: "progress-7", byWork: {
      mistborn_1: { editionId: "ed-1", throughChapter: 38 },
    }}),
    loadApprovedReadingOrderProfile: async () => ({
      profileId: "cosmere-entry", revision: "rev-3",
      rankByWork: { mistborn_2: 1, elantris: 2 },
    }),
    loadRecommendationCatalog: async () => [
      { workId: "mistborn_2", editionId: "ed-2", title: "El Pozo de la Ascensión",
        status: "available", prerequisites: [
          { workId: "mistborn_1", editionId: "ed-1", throughChapter: 38 },
        ] },
      { workId: "elantris", editionId: "ed-e", title: "Elantris",
        status: "available", prerequisites: [] },
    ],
    ...overrides,
  };
}
const request = (p = ports(), extra = {}) => ({
  sessionHandle: "opaque-session", ports: p, ...extra,
});

test("loads profile and progress server-side and returns metadata only", async () => {
  const result = await runHoidRecommendationQuery(request());
  assert.equal(result.status, "ready");
  assert.equal(result.progressRevision, "progress-7");
  assert.deepEqual(result.recommendations.map(x => x.workId), ["mistborn_2", "elantris"]);
  assert.equal(Object.hasOwn(result.recommendations[0], "summary"), false);
});

test("caller cannot inject or override a reading profile", async () => {
  const result = await runHoidRecommendationQuery({
    ...request(), readingOrderProfile: { profileId: "spoiler-free", revision: "fake" },
  });
  assert.equal(result.status, "ready");
  assert.equal(result.profile.profileId, "cosmere-entry");
});

test("unapproved catalog works are omitted rather than assigned a guessed rank", async () => {
  const p = ports({ loadRecommendationCatalog: async () => [
    { workId: "unknown", editionId: "e1", title: "Unknown", status: "available", prerequisites: [] },
  ] });
  const result = await runHoidRecommendationQuery(request(p));
  assert.deepEqual(result.recommendations, []);
});

test("fails closed when the profile registry is unavailable", async () => {
  const result = await runHoidRecommendationQuery(request(ports({
    loadApprovedReadingOrderProfile: async () => null,
  })));
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "UNTRUSTED_READER_OR_PROFILE_STATE");
});

test("fails closed on malformed progress", async () => {
  const result = await runHoidRecommendationQuery(request(ports({
    getAuthenticatedProgress: async () => ({ revision: "p1", byWork: null }),
  })));
  assert.equal(result.status, "abstained");
});

test("rejects accessor-backed profile data without invoking it", async () => {
  let invoked = false;
  const hostile = { profileId: "cosmere-entry", revision: "rev-3", rankByWork: {} };
  Object.defineProperty(hostile, "revision", { enumerable: true, get() { invoked = true; return "rev-3"; } });
  const result = await runHoidRecommendationQuery(request(ports({
    loadApprovedReadingOrderProfile: async () => hostile,
  })));
  assert.equal(result.status, "abstained");
  assert.equal(invoked, false);
});

test("rejects malformed or duplicate catalog entries", async () => {
  const p = ports({ loadRecommendationCatalog: async () => [
    { workId: "elantris", editionId: "e1", title: "Elantris", status: "available", prerequisites: [] },
    { workId: "elantris", editionId: "e1", title: "Elantris", status: "available", prerequisites: [] },
  ] });
  const result = await runHoidRecommendationQuery(request(p));
  assert.equal(result.status, "abstained");
});

test("rejects invalid maxResults", async () => {
  const result = await runHoidRecommendationQuery(request(ports(), { maxResults: 999 }));
  assert.equal(result.status, "abstained");
});
