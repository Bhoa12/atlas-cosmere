import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSourceLineage } from "./source-lineage-policy.mjs";

const registry = {
  "book-chapter": { disposition: "approved", derivedFrom: [] },
  "stream-2026-12-18": { disposition: "quarantined", derivedFrom: [] },
  "transcript-copy": { disposition: "approved", derivedFrom: ["stream-2026-12-18"] },
  "summary-copy": { disposition: "approved", derivedFrom: ["transcript-copy"] }
};
test("allows an independently approved source", () => assert.equal(evaluateSourceLineage("book-chapter", registry).allowed, true));
test("blocks a quarantined source", () => assert.equal(evaluateSourceLineage("stream-2026-12-18", registry).reason, "ancestor-quarantined"));
test("quarantine propagates to a direct derivative", () => assert.equal(evaluateSourceLineage("transcript-copy", registry).reason, "ancestor-quarantined"));
test("quarantine propagates transitively", () => assert.equal(evaluateSourceLineage("summary-copy", registry).reason, "ancestor-quarantined"));
test("unknown ancestors fail closed", () => assert.equal(evaluateSourceLineage("x", { x: { disposition: "approved", derivedFrom: ["missing"] } }).reason, "unknown-ancestor"));
test("pending review fails closed", () => assert.equal(evaluateSourceLineage("x", { x: { disposition: "pending", derivedFrom: [] } }).reason, "source-not-approved"));
test("cycles fail closed", () => assert.equal(evaluateSourceLineage("a", { a: { disposition: "approved", derivedFrom: ["b"] }, b: { disposition: "approved", derivedFrom: ["a"] } }).reason, "lineage-cycle"));
test("malformed lineage fails closed", () => assert.equal(evaluateSourceLineage("x", { x: { disposition: "approved", derivedFrom: "parent" } }).reason, "invalid-lineage"));
test("invalid inputs fail closed", () => { assert.equal(evaluateSourceLineage("", registry).allowed, false); assert.equal(evaluateSourceLineage("x", null).allowed, false); });
test("does not mutate the registry", () => { const copy = structuredClone(registry); const before = JSON.stringify(copy); evaluateSourceLineage("summary-copy", copy); assert.equal(JSON.stringify(copy), before); });
