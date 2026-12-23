import test from "node:test";
import assert from "node:assert/strict";
import { resolveAnswerMode } from "./answer-mode-policy.mjs";

const empty = {
  mode: null, workId: null, editionId: null, frontier: null,
  progressRevision: null, planId: null, spoilerScope: null, catalogueRevision: null
};

test("in-book mode is restricted to the exact edition and chapter-evidence channel", () => {
  const result = resolveAnswerMode({ ...empty, mode: "in_book", workId: "mistborn-1",
    editionId: "edition-a", frontier: 12, progressRevision: "p7" });
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.retrievalChannels, ["chapter_evidence"]);
  assert.equal(result.allowFallback, false);
  assert.equal(result.frontier, 12);
});

test("in-book mode rejects missing edition or progress revision", () => {
  const result = resolveAnswerMode({ ...empty, mode: "in_book", workId: "mistborn-1",
    editionId: null, frontier: 12, progressRevision: "p7" });
  assert.deepEqual(result, { decision: "deny", code: "INVALID_IN_BOOK_SCOPE" });
});

test("cross-work mode accepts only a server-owned plan handle", () => {
  const result = resolveAnswerMode({ ...empty, mode: "cross_work",
    planId: "plan-reader-a-4", progressRevision: "multi-r9" });
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.retrievalChannels, ["chapter_evidence"]);
  assert.equal(result.requireEveryWorkFrontier, true);
  assert.equal(result.allowFallback, false);
});

test("cross-work mode rejects client-supplied work lists or edition overrides", () => {
  const result = resolveAnswerMode({ ...empty, mode: "cross_work",
    planId: "plan-a", progressRevision: "r1", workId: "untrusted-work" });
  assert.deepEqual(result, { decision: "deny", code: "INVALID_CROSS_WORK_PLAN" });
});

test("external mode requires an explicit spoiler scope and remains external-only", () => {
  const result = resolveAnswerMode({ ...empty, mode: "external_cosmere",
    spoilerScope: "catalogue_frontier", catalogueRevision: "catalogue-r3" });
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.retrievalChannels, ["external_context"]);
  assert.equal(result.requiresSpoilerReview, true);
  assert.equal(result.labelAsExternal, true);
  assert.equal(result.allowFallback, false);
});

test("external mode rejects absent or unknown spoiler scope", () => {
  const result = resolveAnswerMode({ ...empty, mode: "external_cosmere",
    spoilerScope: null, catalogueRevision: "catalogue-r3" });
  assert.deepEqual(result, { decision: "deny", code: "EXPLICIT_EXTERNAL_SPOILER_SCOPE_REQUIRED" });
});

test("recommendations use metadata only and cannot retrieve narrative evidence", () => {
  const result = resolveAnswerMode({ ...empty, mode: "reading_recommendation",
    progressRevision: "p3", catalogueRevision: "c2" });
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.retrievalChannels, ["catalogue_metadata", "reading_graph_metadata"]);
  assert.equal(result.narrativeEvidenceAllowed, false);
});

test("unknown modes fail closed instead of silently defaulting to in-book", () => {
  assert.deepEqual(resolveAnswerMode({ ...empty, mode: "auto" }),
    { decision: "deny", code: "INVALID_ANSWER_MODE" });
});

test("accessor-backed request fields are rejected without invoking getters", () => {
  let invoked = false;
  const request = { ...empty, mode: "in_book", workId: "mistborn-1",
    editionId: "edition-a", frontier: 1, progressRevision: "p1" };
  Object.defineProperty(request, "frontier", { enumerable: true, get() { invoked = true; return 1; } });
  assert.equal(resolveAnswerMode(request).decision, "deny");
  assert.equal(invoked, false);
});

test("unknown request properties are rejected", () => {
  assert.equal(resolveAnswerMode({ ...empty, mode: "external_cosmere",
    spoilerScope: "all_cosmere", catalogueRevision: "c1", allowSpoilers: true }).decision, "deny");
});
