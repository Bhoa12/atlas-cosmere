import test from "node:test";
import assert from "node:assert/strict";
import { evaluateReadingRecommendations as evaluate } from "./recommend-reading.mjs";

const profile = { profileId: "reader-default", revision: "2026-12-18.1" };
const evaluateReadingRecommendations = (input) =>
  evaluate({ readingOrderProfile: profile, ...input });

const progress = {
  mistborn1: { editionId: "ed-m1", throughChapter: 38 },
  mistborn2: { editionId: "ed-m2", throughChapter: 12 },
};
const candidate = (overrides = {}) => ({
  workId: "warbreaker", editionId: "ed-wb", title: "El aliento de los dioses",
  catalogRank: 4, profileId: profile.profileId, profileRevision: profile.revision, status: "available", prerequisites: [
    { workId: "mistborn1", editionId: "ed-m1", throughChapter: 20 }
  ], ...overrides
});

test("recommends only candidates whose declared prerequisites are complete", () => {
  const result = evaluateReadingRecommendations({ progressByWork: progress, candidates: [candidate()] });
  assert.equal(result.allowed, true);
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].workId, "warbreaker");
});

test("does not recommend a candidate when any prerequisite is beyond progress", () => {
  const result = evaluateReadingRecommendations({
    progressByWork: progress,
    candidates: [candidate({ prerequisites: [
      { workId: "mistborn1", editionId: "ed-m1", throughChapter: 20 },
      { workId: "mistborn2", editionId: "ed-m2", throughChapter: 13 }
    ] })]
  });
  assert.deepEqual(result.recommendations, []);
});

test("unknown prerequisite fails closed by withholding the recommendation", () => {
  const result = evaluateReadingRecommendations({
    progressByWork: progress,
    candidates: [candidate({ prerequisites: [
      { workId: "unknown", editionId: "ed-x", throughChapter: 1 }
    ] })]
  });
  assert.deepEqual(result.recommendations, []);
});

test("does not recommend a work already started", () => {
  const result = evaluateReadingRecommendations({
    progressByWork: { ...progress, warbreaker: { editionId: "ed-wb", throughChapter: 1 } },
    candidates: [candidate()]
  });
  assert.deepEqual(result.recommendations, []);
});

test("does not silently treat an edition mismatch as unread", () => {
  const result = evaluateReadingRecommendations({
    progressByWork: { ...progress, warbreaker: { editionId: "different-edition", throughChapter: 0 } },
    candidates: [candidate()]
  });
  assert.deepEqual(result.recommendations, []);
});

test("rejects duplicate catalog work identifiers", () => {
  const result = evaluateReadingRecommendations({ progressByWork: progress, candidates: [candidate(), candidate({ catalogRank: 5 })] });
  assert.equal(result.code, "INVALID_CATALOG_CANDIDATE");
});

test("rejects malformed or accessor-backed candidate data without invoking getters", () => {
  let called = false;
  const bad = Object.defineProperty(candidate(), "title", { enumerable: true, get() { called = true; return "spoiler"; } });
  const result = evaluateReadingRecommendations({ progressByWork: progress, candidates: [bad] });
  assert.equal(result.allowed, false);
  assert.equal(called, false);
});

test("sorts only by explicit catalog rank and never invents reading order", () => {
  const result = evaluateReadingRecommendations({
    progressByWork: progress,
    candidates: [candidate({ workId: "z", catalogRank: 9 }), candidate({ workId: "a", catalogRank: 2 })]
  });
  assert.deepEqual(result.recommendations.map(x => x.workId), ["a", "z"]);
});

test("rejects invalid result limits", () => {
  const result = evaluateReadingRecommendations({ progressByWork: progress, candidates: [], maxResults: 0 });
  assert.equal(result.code, "INVALID_RESULT_LIMIT");
});

test("fails closed when hostile proxies throw during inspection", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("trap"); } });
  const result = evaluateReadingRecommendations({ progressByWork: hostile, candidates: [] });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "UNTRUSTED_RECOMMENDATION_INPUT");
  assert.deepEqual(result.recommendations, []);
});

test("withholds a candidate when its reader-progress record is malformed", () => {
  const malformed = Object.defineProperty({}, "editionId", {
    enumerable: true, get() { throw new Error("progress getter"); }
  });
  const result = evaluateReadingRecommendations({
    progressByWork: { ...progress, warbreaker: malformed },
    candidates: [candidate()]
  });
  assert.deepEqual(result.recommendations, []);
});

test("rejects candidates ranked under a different profile or stale profile revision", () => {
  const wrongProfile = evaluateReadingRecommendations({
    progressByWork: progress,
    candidates: [candidate({ profileId: "chronological", profileRevision: "old" })]
  });
  assert.equal(wrongProfile.code, "INVALID_CATALOG_CANDIDATE");
});

test("requires an explicit approved reading-order profile", () => {
  const result = evaluate({ progressByWork: progress, candidates: [candidate()] });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "INVALID_RECOMMENDATION_INPUT");
});
