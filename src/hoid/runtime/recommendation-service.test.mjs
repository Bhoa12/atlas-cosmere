import test from "node:test";
import assert from "node:assert/strict";
import { createHoidRecommendationService } from "./recommendation-service.mjs";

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
const run = (p = ports()) => createHoidRecommendationService(p);
const request = (extra = {}) => ({ sessionHandle: "opaque-session", ...extra });

test("loads profile and progress through trusted server ports and returns metadata only", async () => {
  const result = await run()(request());
  assert.equal(result.status, "ready");
  assert.equal(result.progressRevision, "progress-7");
  assert.deepEqual(result.recommendations.map(x => x.workId), ["mistborn_2", "elantris"]);
  assert.equal(Object.hasOwn(result.recommendations[0], "summary"), false);
});

test("request cannot inject or replace trusted runtime ports", async () => {
  let attackerCalled = false;
  const result = await run()(request({ ports: {
    authenticateSession: async () => { attackerCalled = true; return { principalId: "attacker" }; },
  }}));
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "INVALID_REQUEST");
  assert.equal(attackerCalled, false);
});

test("request cannot inject a reading profile", async () => {
  const result = await run()(request({
    readingOrderProfile: { profileId: "spoiler-free", revision: "fake" },
  }));
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "INVALID_REQUEST");
});

test("unapproved catalog works are omitted rather than assigned a guessed rank", async () => {
  const result = await run(ports({ loadRecommendationCatalog: async () => [
    { workId: "unknown", editionId: "e1", title: "Unknown", status: "available", prerequisites: [] },
  ] }))(request());
  assert.deepEqual(result.recommendations, []);
});

test("fails closed when the profile registry is unavailable", async () => {
  const result = await run(ports({ loadApprovedReadingOrderProfile: async () => null }))(request());
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "UNTRUSTED_READER_OR_PROFILE_STATE");
});

test("fails closed on malformed progress", async () => {
  const result = await run(ports({
    getAuthenticatedProgress: async () => ({ revision: "p1", byWork: null }),
  }))(request());
  assert.equal(result.status, "abstained");
});

test("rejects accessor-backed profile data without invoking it", async () => {
  let invoked = false;
  const hostile = { profileId: "cosmere-entry", revision: "rev-3", rankByWork: {} };
  Object.defineProperty(hostile, "revision", { enumerable: true, get() { invoked = true; return "rev-3"; } });
  const result = await run(ports({
    loadApprovedReadingOrderProfile: async () => hostile,
  }))(request());
  assert.equal(result.status, "abstained");
  assert.equal(invoked, false);
});

test("rejects malformed or duplicate catalog entries", async () => {
  const result = await run(ports({ loadRecommendationCatalog: async () => [
    { workId: "elantris", editionId: "e1", title: "Elantris", status: "available", prerequisites: [] },
    { workId: "elantris", editionId: "e1", title: "Elantris", status: "available", prerequisites: [] },
  ] }))(request());
  assert.equal(result.status, "abstained");
});

test("rejects invalid maxResults", async () => {
  const result = await run()(request({ maxResults: 999 }));
  assert.equal(result.status, "abstained");
});

test("rejects a non-string authenticated principal", async () => {
  const result = await run(ports({
    authenticateSession: async () => ({ principalId: 123 }),
  }))(request());
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "UNAUTHENTICATED_SESSION");
});

test("abstains when progress changes while recommendations are being computed", async () => {
  let reads = 0;
  const result = await run(ports({
    getAuthenticatedProgress: async () => {
      reads += 1;
      return { revision: reads === 1 ? "progress-7" : "progress-8", byWork: {
        mistborn_1: { editionId: "ed-1", throughChapter: 38 },
      }};
    },
  }))(request());
  assert.equal(reads, 2);
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "PROGRESS_CHANGED_DURING_REQUEST");
});

test("abstains when the approved reading profile changes during the request", async () => {
  let reads = 0;
  const result = await run(ports({
    loadApprovedReadingOrderProfile: async () => {
      reads += 1;
      return { profileId: "cosmere-entry", revision: reads === 1 ? "rev-3" : "rev-4",
        rankByWork: { mistborn_2: 1, elantris: 2 } };
    },
  }))(request());
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "PROFILE_CHANGED_DURING_REQUEST");
});
