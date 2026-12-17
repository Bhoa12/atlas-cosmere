import test from "node:test";
import assert from "node:assert/strict";
import { checkAttestationFrontierCoverage } from "./attestation-frontier-coverage.mjs";

const scope = (overrides = {}) => ({ workId: "mistborn", editionId: "en-01", manifestRevision: "m-a1", maxUnitOrdinal: 12, ...overrides });
const verification = (overrides = {}) => ({ valid: true, allowed: false, spoilerLevel: "major", scopes: [scope()], ...overrides });

test("covers an exact edition and manifest when reader progress reaches the affected unit", () => {
  const result = checkAttestationFrontierCoverage(verification(), [scope({ maxUnitOrdinal: 18 })]);
  assert.equal(result.covered, true);
  assert.equal(result.consentRequired, true);
});
test("does not compare ordinals across editions", () => {
  assert.equal(checkAttestationFrontierCoverage(verification(), [scope({ editionId: "es-02", maxUnitOrdinal: 99 })]).reason, "frontier_missing");
});
test("does not compare ordinals across manifest revisions", () => {
  assert.equal(checkAttestationFrontierCoverage(verification(), [scope({ manifestRevision: "m-b2", maxUnitOrdinal: 99 })]).reason, "frontier_missing");
});
test("rejects a scope beyond the reader frontier", () => {
  assert.equal(checkAttestationFrontierCoverage(verification(), [scope({ maxUnitOrdinal: 11 })]).reason, "frontier_exceeded");
});
test("requires a frontier for every affected work", () => {
  assert.equal(checkAttestationFrontierCoverage(verification({ scopes: [scope(), scope({ workId: "roshar" })] }), [scope()]).reason, "frontier_missing");
});
test("accepts a verified spoiler-free source with no scopes", () => {
  const result = checkAttestationFrontierCoverage({ valid: true, allowed: true, spoilerLevel: "none", scopes: [] }, []);
  assert.equal(result.covered, true);
  assert.equal(result.consentRequired, false);
});
test("does not convert coverage into spoiler consent", () => {
  const result = checkAttestationFrontierCoverage(verification(), [scope()]);
  assert.equal(result.covered, true);
  assert.equal(result.consentRequired, true);
  assert.equal("allowed" in result, false);
});
test("rejects duplicate trusted frontiers and duplicate scopes", () => {
  assert.equal(checkAttestationFrontierCoverage(verification(), [scope(), scope()]).reason, "duplicate_frontier");
  assert.equal(checkAttestationFrontierCoverage(verification({ scopes: [scope(), scope()] }), [scope()]).reason, "duplicate_scope");
});
test("rejects sparse arrays and accessor-backed records without invoking getters", () => {
  const sparse = new Array(1);
  assert.equal(checkAttestationFrontierCoverage(verification(), sparse).reason, "invalid_contract");
  let called = false;
  const hostile = scope();
  Object.defineProperty(hostile, "editionId", { enumerable: true, get() { called = true; return "en-01"; } });
  assert.equal(checkAttestationFrontierCoverage(verification(), [hostile]).reason, "invalid_frontier");
  assert.equal(called, false);
});
test("fails closed on invalid verification and hostile proxy traps", () => {
  assert.equal(checkAttestationFrontierCoverage({ valid: false, allowed: false, spoilerLevel: "unknown", scopes: [] }, []).covered, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(checkAttestationFrontierCoverage(hostile, []).reason, "invalid_contract");
});
