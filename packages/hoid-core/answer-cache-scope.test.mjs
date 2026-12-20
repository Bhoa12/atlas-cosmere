import test from "node:test";
import assert from "node:assert/strict";
import {
  ANSWER_CACHE_SCOPE_FIELDS,
  createAnswerCacheKey,
  isAnswerCacheScopeCurrent
} from "./answer-cache-scope.mjs";

const validScope = () => ({
  schemaVersion: "1",
  pipelineVersion: "hoid.secure-answer.v1",
  subjectId: "reader-1",
  workId: "mistborn-final-empire",
  editionId: "epub-es-edition-a",
  progressRevision: "progress-r12",
  quarantineRegistryVersion: "quarantine-v8"
});

test("creates a deterministic opaque key for a complete trusted scope", () => {
  const scope = validScope();
  const first = createAnswerCacheKey(scope);
  assert.equal(first, createAnswerCacheKey({ ...scope }));
  assert.match(first, /^hoid:answer-cache:v1:[a-f0-9]{64}$/u);
  assert.equal(first.includes(scope.subjectId), false);
  assert.equal(first.includes(scope.editionId), false);
});

test("all safety dimensions participate in cache identity", () => {
  const baseline = validScope();
  for (const field of ANSWER_CACHE_SCOPE_FIELDS) {
    const changed = { ...baseline, [field]: field === "schemaVersion"
      ? "2" : baseline[field] + "-changed" };
    assert.notEqual(createAnswerCacheKey(baseline), createAnswerCacheKey(changed), field);
  }
});

test("progress advancement invalidates an otherwise identical cache entry", () => {
  const cached = validScope();
  const current = { ...cached, progressRevision: "progress-r13" };
  assert.equal(isAnswerCacheScopeCurrent(cached, current), false);
});

test("quarantine registry updates invalidate cached answers", () => {
  const cached = validScope();
  const current = { ...cached, quarantineRegistryVersion: "quarantine-v9" };
  assert.equal(isAnswerCacheScopeCurrent(cached, current), false);
});

test("reader, work, and edition boundaries cannot share cache entries", () => {
  const cached = validScope();
  for (const field of ["subjectId", "workId", "editionId"]) {
    assert.equal(isAnswerCacheScopeCurrent(cached, {
      ...cached, [field]: cached[field] + "-other"
    }), false);
  }
});

test("pipeline version changes invalidate prior generated answers", () => {
  const cached = validScope();
  assert.equal(isAnswerCacheScopeCurrent(cached, {
    ...cached, pipelineVersion: "hoid.secure-answer.v2"
  }), false);
});

test("missing, malformed, or extra scope fields fail closed", () => {
  const scope = validScope();
  assert.equal(createAnswerCacheKey({ ...scope, editionId: undefined }), null);
  assert.equal(createAnswerCacheKey({ ...scope, extra: "untrusted" }), null);
  assert.equal(createAnswerCacheKey({ ...scope, subjectId: " " }), null);
  assert.equal(createAnswerCacheKey({ ...scope, workId: "x\nspoof" }), null);
  assert.equal(isAnswerCacheScopeCurrent(scope, null), false);
});

test("accessor-backed scope fields are rejected without invoking the getter", () => {
  const scope = validScope();
  let invoked = false;
  Object.defineProperty(scope, "editionId", {
    enumerable: true,
    get() { invoked = true; return "attacker-edition"; }
  });
  assert.equal(createAnswerCacheKey(scope), null);
  assert.equal(invoked, false);
});

test("symbol keys and arrays are rejected", () => {
  const scope = validScope();
  scope[Symbol("unexpected")] = "value";
  assert.equal(createAnswerCacheKey(scope), null);
  assert.equal(createAnswerCacheKey([]), null);
});

test("revoked proxies fail closed when reflective inspection throws", () => {
  const revocable = Proxy.revocable(validScope(), {});
  revocable.revoke();
  assert.equal(createAnswerCacheKey(revocable.proxy), null);
});
