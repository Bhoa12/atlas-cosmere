import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";

const validEvidence = { workId: "work-a", chapterOrdinal: 3 };

test("denies accessor-backed fields without invoking the getter", () => {
  let invoked = false;
  const progress = { workId: "work-a", chapterOrdinal: 3 };
  Object.defineProperty(progress, "chapterOrdinal", {
    enumerable: true,
    get() { invoked = true; throw new Error("must not execute"); }
  });
  assert.deepEqual(authorizeEvidenceByProgress({ progress, evidence: validEvidence }),
    { allowed: false, reason: "invalid_input" });
  assert.equal(invoked, false);
});

test("contains proxy traps that throw during inspection", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("trap"); } });
  assert.deepEqual(authorizeEvidenceByProgress({ progress: hostile, evidence: validEvidence }),
    { allowed: false, reason: "invalid_input" });
});

test("rejects accessor-backed top-level request fields", () => {
  let invoked = false;
  const input = {};
  Object.defineProperty(input, "progress", { get() { invoked = true; return {}; } });
  input.evidence = validEvidence;
  assert.deepEqual(authorizeEvidenceByProgress(input), { allowed: false, reason: "invalid_input" });
  assert.equal(invoked, false);
});
