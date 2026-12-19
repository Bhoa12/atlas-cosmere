import test from "node:test";
import assert from "node:assert/strict";
import { authorizeExternalSource } from "./external-source-policy.mjs";

const reader = {
  authenticated: true,
  revision: 7,
  completedThroughByWork: { mistborn1: 12, firesOfDecember: 0 },
  globalSpoilerConsent: false,
  allCatalogWorksCompleted: false
};
const base = {
  sourceId: "dragonsteel-post-2026-12-16",
  reviewStatus: "approved",
  quarantined: false,
  provenance: { url: "https://example.org/post", publishedAt: "2026-12-16" },
  spoilerScope: { kind: "chapter", workId: "mistborn1", requiredChapter: 12 }
};

test("allows an approved chapter-scoped source at the completed boundary", () => {
  assert.equal(authorizeExternalSource(base, reader).allowed, true);
});
test("blocks evidence beyond confirmed reading progress", () => {
  const result = authorizeExternalSource({ ...base, spoilerScope: { ...base.spoilerScope, requiredChapter: 13 } }, reader);
  assert.deepEqual(result, { allowed: false, reason: "chapter_not_completed" });
});
test("blocks quarantined sources even when their scope matches", () => {
  assert.equal(authorizeExternalSource({ ...base, quarantined: true }, reader).reason, "source_quarantined");
});
test("blocks unreviewed sources", () => {
  assert.equal(authorizeExternalSource({ ...base, reviewStatus: "pending" }, reader).reason, "source_not_approved");
});
test("blocks missing provenance", () => {
  assert.equal(authorizeExternalSource({ ...base, provenance: {} }, reader).reason, "incomplete_provenance");
});
test("blocks unauthenticated or unversioned reader state", () => {
  assert.equal(authorizeExternalSource(base, { ...reader, authenticated: false }).reason, "untrusted_reader_state");
});
test("blocks unknown or global scope without explicit consent and full completion", () => {
  assert.equal(authorizeExternalSource({ ...base, spoilerScope: { kind: "unknown" } }, reader).reason, "unknown_scope");
  assert.equal(authorizeExternalSource({ ...base, spoilerScope: { kind: "global_cosmere" } }, reader).allowed, false);
});
test("requires explicit consent and completion for global Cosmere scope", () => {
  const full = { ...reader, globalSpoilerConsent: true, allCatalogWorksCompleted: true };
  assert.equal(authorizeExternalSource({ ...base, spoilerScope: { kind: "global_cosmere" } }, full).allowed, true);
});
test("does not mutate source or reader state", () => {
  const before = structuredClone({ base, reader });
  authorizeExternalSource(base, reader);
  assert.deepEqual({ base, reader }, before);
});

test("requires an explicit full-work completion boundary", () => {
  const result = authorizeExternalSource({ ...base, spoilerScope: { kind: "work", workId: "mistborn1" } }, reader);
  assert.equal(result.reason, "invalid_work_boundary");
});
