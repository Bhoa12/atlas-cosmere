import test from "node:test";
import assert from "node:assert/strict";
import { evaluateExternalSource } from "./external-source-spoiler-gate.mjs";

const progress = [{ workId: "mistborn-era1-edition-a", unitOrdinal: 12 }];
const source = (overrides = {}) => ({
  sourceId: "dragonsteel-post-01",
  sourceType: "official",
  url: "https://www.dragonsteelbooks.com/example",
  spoilerLevel: "none",
  scopes: [],
  ...overrides,
});

test("admits explicitly spoiler-free HTTPS source", () => {
  assert.deepEqual(evaluateExternalSource(source(), progress), {
    allowed: true, reason: "explicitly_spoiler_free",
  });
});

test("blocks unknown spoiler classification", () => {
  assert.equal(evaluateExternalSource(source({ spoilerLevel: "unknown" }), progress).allowed, false);
});

test("blocks spoiler-bearing source without explicit consent", () => {
  const item = source({ spoilerLevel: "minor", scopes: [{ workId: progress[0].workId, maxUnitOrdinal: 8 }] });
  assert.equal(evaluateExternalSource(item, progress).reason, "explicit_scoped_consent_required");
});

test("admits scoped material only after frontier and explicit consent", () => {
  const item = source({ spoilerLevel: "minor", scopes: [{ workId: progress[0].workId, maxUnitOrdinal: 8 }] });
  assert.equal(evaluateExternalSource(item, progress, { allowScopedSpoilers: true }).allowed, true);
});

test("blocks scope beyond the reader frontier", () => {
  const item = source({ spoilerLevel: "moderate", scopes: [{ workId: progress[0].workId, maxUnitOrdinal: 13 }] });
  assert.equal(evaluateExternalSource(item, progress, { allowScopedSpoilers: true }).reason, "source_exceeds_reading_frontier");
});

test("blocks scope for a work without progress", () => {
  const item = source({ spoilerLevel: "major", scopes: [{ workId: "stormlight-edition-a", maxUnitOrdinal: 1 }] });
  assert.equal(evaluateExternalSource(item, progress, { allowScopedSpoilers: true }).allowed, false);
});

test("rejects HTTP and credential-bearing URLs", () => {
  assert.equal(evaluateExternalSource(source({ url: "http://example.org" }), progress).allowed, false);
  assert.equal(evaluateExternalSource(source({ url: "https://user:pass@example.org" }), progress).allowed, false);
});

test("rejects sparse scope arrays", () => {
  const scopes = new Array(1);
  assert.equal(evaluateExternalSource(source({ spoilerLevel: "minor", scopes }), progress, { allowScopedSpoilers: true }).allowed, false);
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const item = source();
  Object.defineProperty(item, "spoilerLevel", { enumerable: true, get() { invoked = true; return "none"; } });
  assert.equal(evaluateExternalSource(item, progress).allowed, false);
  assert.equal(invoked, false);
});

test("rejects duplicate work scopes and duplicate progress entries", () => {
  const duplicateScopes = source({ spoilerLevel: "minor", scopes: [
    { workId: progress[0].workId, maxUnitOrdinal: 2 },
    { workId: progress[0].workId, maxUnitOrdinal: 3 },
  ] });
  assert.equal(evaluateExternalSource(duplicateScopes, progress, { allowScopedSpoilers: true }).reason, "invalid_source_scope");
  assert.equal(evaluateExternalSource(source(), [...progress, ...progress]).reason, "invalid_progress");
});

test("rejects unknown fields and conflicting spoiler-free scopes", () => {
  assert.equal(evaluateExternalSource({ ...source(), trusted: true }, progress).reason, "invalid_source_contract");
  assert.equal(evaluateExternalSource(source({ scopes: [{ workId: "x", maxUnitOrdinal: 0 }] }), progress).reason, "scope_conflicts_with_no_spoilers");
});

test("rejects option accessors and unknown option fields", () => {
  let invoked = false;
  const options = {};
  Object.defineProperty(options, "allowScopedSpoilers", { enumerable: true, get() { invoked = true; return true; } });
  const scoped = source({ spoilerLevel: "minor", scopes: [{ workId: progress[0].workId, maxUnitOrdinal: 1 }] });
  assert.equal(evaluateExternalSource(scoped, progress, options).reason, "invalid_options");
  assert.equal(invoked, false);
  assert.equal(evaluateExternalSource(scoped, progress, { allowScopedSpoilers: true, bypass: true }).reason, "invalid_options");
});

test("accepts an empty options record while preserving the safe default", () => {
  assert.deepEqual(evaluateExternalSource(source(), progress, {}), {
    allowed: true, reason: "explicitly_spoiler_free",
  });
});
