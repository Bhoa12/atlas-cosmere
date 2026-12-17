import test from "node:test";
import assert from "node:assert/strict";
import { verifySourceClassification } from "./source-classification-attestation.mjs";

const now = Date.parse("2026-12-17T12:00:00.000Z");
const expected = {
  sourceId: "dragonsteel-article-01",
  url: "https://www.dragonsteelbooks.com/article",
  contentSha256: "a".repeat(64),
};
const attestation = (overrides = {}) => ({
  ...expected,
  spoilerLevel: "none",
  scopes: [],
  classifier: { kind: "human", id: "reviewer-01", version: "1" },
  policyVersion: "1",
  classifiedAt: "2026-12-17T11:00:00.000Z",
  expiresAt: "2026-12-18T11:00:00.000Z",
  ...overrides,
});

test("accepts a current human-reviewed spoiler-free source snapshot", () => {
  const result = verifySourceClassification(attestation(), expected, now);
  assert.equal(result.valid, true);
  assert.equal(result.allowed, true);
  assert.equal(result.reason, "verified_spoiler_free_snapshot");
});

test("accepts a valid scoped classification but does not itself authorize spoilers", () => {
  const result = verifySourceClassification(attestation({
    spoilerLevel: "minor",
    scopes: [{ workId: "mistborn-edition-a", maxUnitOrdinal: 12 }],
  }), expected, now);
  assert.equal(result.valid, true);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "valid_scoped_classification");
});

test("rejects a changed source URL or content digest", () => {
  assert.equal(verifySourceClassification(attestation(), { ...expected, contentSha256: "b".repeat(64) }, now).reason,
    "source_snapshot_mismatch");
});

test("rejects an expired attestation", () => {
  assert.equal(verifySourceClassification(attestation({ expiresAt: "2026-12-17T11:59:59.000Z" }), expected, now).reason,
    "attestation_expired");
});

test("rejects future-dated classifications", () => {
  assert.equal(verifySourceClassification(attestation({ classifiedAt: "2026-12-17T12:01:00.000Z" }), expected, now).reason,
    "attestation_from_future");
});

test("rejects non-canonical and overlong validity windows", () => {
  assert.equal(verifySourceClassification(attestation({ classifiedAt: "2026-12-17T11:00:00Z" }), expected, now).reason,
    "invalid_attestation_window");
  assert.equal(verifySourceClassification(attestation({ expiresAt: "2027-02-01T11:00:00.000Z" }), expected, now).reason,
    "invalid_attestation_window");
});

test("rejects unknown classifications", () => {
  assert.equal(verifySourceClassification(attestation({ spoilerLevel: "unknown", scopes: [{ workId: "w", maxUnitOrdinal: 1 }] }), expected, now).reason,
    "classification_unknown");
});

test("rejects inconsistent or malformed scopes", () => {
  assert.equal(verifySourceClassification(attestation({ scopes: [{ workId: "w", maxUnitOrdinal: 1 }] }), expected, now).reason,
    "conflicting_scope");
  assert.equal(verifySourceClassification(attestation({
    spoilerLevel: "major", scopes: [{ workId: "w", maxUnitOrdinal: -1 }],
  }), expected, now).reason, "invalid_scope");
});

test("rejects sparse arrays and duplicate work scopes", () => {
  const sparse = new Array(1);
  assert.equal(verifySourceClassification(attestation({ spoilerLevel: "minor", scopes: sparse }), expected, now).reason,
    "invalid_attestation");
  assert.equal(verifySourceClassification(attestation({
    spoilerLevel: "minor",
    scopes: [{ workId: "w", maxUnitOrdinal: 1 }, { workId: "w", maxUnitOrdinal: 2 }],
  }), expected, now).reason, "invalid_scope");
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const item = attestation();
  Object.defineProperty(item, "spoilerLevel", { enumerable: true, get() { invoked = true; return "none"; } });
  assert.equal(verifySourceClassification(item, expected, now).reason, "invalid_attestation");
  assert.equal(invoked, false);
});

test("returns immutable normalized scope and classifier records", () => {
  const result = verifySourceClassification(attestation(), expected, now);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.scopes), true);
  assert.equal(Object.isFrozen(result.classifier), true);
});

test("rejects non-HTTPS and credential-bearing source identities", () => {
  assert.equal(verifySourceClassification(attestation({ url: "http://example.org" }), expected, now).reason,
    "invalid_attestation");
  assert.equal(verifySourceClassification(attestation({ url: "https://user:pass@example.org" }), expected, now).reason,
    "invalid_attestation");
});

test("fails closed when hostile proxy traps throw", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(verifySourceClassification(hostile, expected, now).reason, "invalid_contract");
  assert.equal(verifySourceClassification(attestation(), hostile, now).reason, "invalid_contract");
});

test("rejects arrays with altered prototypes instead of invoking inherited methods", () => {
  const scopes = [];
  Object.setPrototypeOf(scopes, { map() { throw new Error("must not execute"); } });
  assert.equal(verifySourceClassification(attestation({ scopes }), expected, now).reason, "invalid_attestation");
});
