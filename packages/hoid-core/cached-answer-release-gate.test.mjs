import test from "node:test";
import assert from "node:assert/strict";
import {
  CACHED_ANSWER_RELEASE_CHECK_FIELDS,
  evaluateCachedAnswerRelease
} from "./cached-answer-release-gate.mjs";

const secret = "test-only-release-gate-secret-at-least-32-bytes";
const scope = () => ({
  schemaVersion: "2",
  pipelineVersion: "hoid.secure-answer.v1",
  subjectId: "reader-1",
  workId: "mistborn-final-empire",
  editionId: "epub-es-a",
  progressRevision: "r12",
  quarantineRegistryVersion: "q8",
  sourceRegistryVersion: "s4",
  authorizationPolicyVersion: "a3",
  evidenceSnapshotVersion: "e19"
});
const checks = () => Object.fromEntries(
  CACHED_ANSWER_RELEASE_CHECK_FIELDS.map(field => [field, true])
);
const request = () => ({
  cachedScope: scope(),
  currentScope: scope(),
  secret,
  envelope: {
    answerId: "answer-1",
    payloadDigest: "a".repeat(64),
    evidenceSnapshotVersion: "e19"
  },
  checks: checks()
});

test("releases only as a candidate when current scope and all fresh checks pass", () => {
  assert.equal(evaluateCachedAnswerRelease(request()), "release_candidate");
});

test("a progress, edition, policy, source, or quarantine change becomes a cache miss", () => {
  for (const field of [
    "progressRevision", "editionId", "authorizationPolicyVersion",
    "sourceRegistryVersion", "quarantineRegistryVersion"
  ]) {
    const input = request();
    input.currentScope[field] += "-changed";
    assert.equal(evaluateCachedAnswerRelease(input), "cache_miss", field);
  }
});

test("every final authorization check is mandatory and must be literal true", () => {
  for (const field of CACHED_ANSWER_RELEASE_CHECK_FIELDS) {
    const input = request();
    input.checks[field] = false;
    assert.equal(evaluateCachedAnswerRelease(input), "cache_miss", field);
    input.checks[field] = "true";
    assert.equal(evaluateCachedAnswerRelease(input), "cache_miss", field);
  }
});

test("evidence snapshot mismatch or malformed payload digest fails closed", () => {
  const input = request();
  input.envelope.evidenceSnapshotVersion = "e18";
  assert.equal(evaluateCachedAnswerRelease(input), "cache_miss");
  const malformed = request();
  malformed.envelope.payloadDigest = "not-a-digest";
  assert.equal(evaluateCachedAnswerRelease(malformed), "cache_miss");
});

test("missing, extra, accessor-backed, and revoked proxy records fail closed", () => {
  assert.equal(evaluateCachedAnswerRelease(null), "cache_miss");
  const extra = request();
  extra.checks.unreviewed = true;
  assert.equal(evaluateCachedAnswerRelease(extra), "cache_miss");
  const accessor = request();
  Object.defineProperty(accessor.checks, "semanticSupport", {
    enumerable: true, get() { throw new Error("must not execute"); }
  });
  assert.equal(evaluateCachedAnswerRelease(accessor), "cache_miss");
  const revocable = Proxy.revocable(request(), {});
  revocable.revoke();
  assert.equal(evaluateCachedAnswerRelease(revocable.proxy), "cache_miss");
});
