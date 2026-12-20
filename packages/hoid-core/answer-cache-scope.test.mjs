import test from "node:test";
import assert from "node:assert/strict";
import {
  ANSWER_CACHE_SCOPE_FIELDS,
  createAnswerCacheKey,
  isAnswerCacheScopeCurrent
} from "./answer-cache-scope.mjs";

const SECRET = "test-only-cache-secret-with-at-least-32-bytes";
const validScope = () => ({
  schemaVersion: "2",
  pipelineVersion: "hoid.secure-answer.v1",
  subjectId: "reader-1",
  workId: "mistborn-final-empire",
  editionId: "epub-es-edition-a",
  progressRevision: "progress-r12",
  quarantineRegistryVersion: "quarantine-v8",
  sourceRegistryVersion: "sources-v4",
  authorizationPolicyVersion: "auth-policy-v3",
  evidenceSnapshotVersion: "evidence-v19"
});

test("creates a deterministic HMAC key for a complete trusted scope", () => {
  const scope = validScope();
  const first = createAnswerCacheKey(scope, SECRET);
  assert.equal(first, createAnswerCacheKey({ ...scope }, SECRET));
  assert.match(first, /^hoid:answer-cache:v2:[a-f0-9]{64}$/u);
  assert.equal(first.includes(scope.subjectId), false);
  assert.equal(first.includes(scope.editionId), false);
  assert.notEqual(first, createAnswerCacheKey(scope, "different-secret-with-at-least-32-bytes"));
});

test("all safety dimensions participate in cache identity", () => {
  const baseline = validScope();
  for (const field of ANSWER_CACHE_SCOPE_FIELDS) {
    const changed = { ...baseline, [field]: field === "schemaVersion"
      ? "3" : baseline[field] + "-changed" };
    assert.notEqual(createAnswerCacheKey(baseline, SECRET),
      createAnswerCacheKey(changed, SECRET), field);
  }
});

test("progress advancement invalidates an otherwise identical cache entry", () => {
  const cached = validScope();
  const current = { ...cached, progressRevision: "progress-r13" };
  assert.equal(isAnswerCacheScopeCurrent(cached, current, SECRET), false);
});

test("quarantine registry updates invalidate cached answers", () => {
  const cached = validScope();
  const current = { ...cached, quarantineRegistryVersion: "quarantine-v9" };
  assert.equal(isAnswerCacheScopeCurrent(cached, current, SECRET), false);
});

test("reader, work, and edition boundaries cannot share cache entries", () => {
  const cached = validScope();
  for (const field of ["subjectId", "workId", "editionId"]) {
    assert.equal(isAnswerCacheScopeCurrent(cached, {
      ...cached, [field]: cached[field] + "-other"
    }, SECRET), false);
  }
});

test("pipeline version changes invalidate prior generated answers", () => {
  const cached = validScope();
  assert.equal(isAnswerCacheScopeCurrent(cached, {
    ...cached, pipelineVersion: "hoid.secure-answer.v2"
  }, SECRET), false);
});

test("missing, malformed, extra scope fields, or weak secrets fail closed", () => {
  const scope = validScope();
  assert.equal(createAnswerCacheKey({ ...scope, editionId: undefined }, SECRET), null);
  assert.equal(createAnswerCacheKey({ ...scope, extra: "untrusted" }, SECRET), null);
  assert.equal(createAnswerCacheKey({ ...scope, subjectId: " " }, SECRET), null);
  assert.equal(createAnswerCacheKey({ ...scope, workId: "x\nspoof" }, SECRET), null);
  assert.equal(createAnswerCacheKey(scope, "short"), null);
  assert.equal(isAnswerCacheScopeCurrent(scope, null, SECRET), false);
});

test("accessor-backed scope fields are rejected without invoking the getter", () => {
  const scope = validScope();
  let invoked = false;
  Object.defineProperty(scope, "editionId", {
    enumerable: true,
    get() { invoked = true; return "attacker-edition"; }
  });
  assert.equal(createAnswerCacheKey(scope, SECRET), null);
  assert.equal(invoked, false);
});

test("symbol keys and arrays are rejected", () => {
  const scope = validScope();
  scope[Symbol("unexpected")] = "value";
  assert.equal(createAnswerCacheKey(scope, SECRET), null);
  assert.equal(createAnswerCacheKey([], SECRET), null);
});

test("revoked proxies fail closed when reflective inspection throws", () => {
  const revocable = Proxy.revocable(validScope(), {});
  revocable.revoke();
  assert.equal(createAnswerCacheKey(revocable.proxy, SECRET), null);
});
