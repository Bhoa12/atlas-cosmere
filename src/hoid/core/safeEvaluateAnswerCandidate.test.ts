import test from "node:test";
import assert from "node:assert/strict";
import { safelyEvaluateAnswerCandidate } from "./safeEvaluateAnswerCandidate.ts";

test("converts a throwing candidate getter into a typed denial", () => {
  const hostile = Object.defineProperty({}, "text", {
    get() { throw new Error("hostile getter"); },
  });
  assert.deepEqual(safelyEvaluateAnswerCandidate(hostile as never), {
    allowed: false,
    reason: "invalid-input",
  });
});

test("preserves ordinary policy denials", () => {
  assert.deepEqual(safelyEvaluateAnswerCandidate({
    text: "",
    claims: [],
    evidence: [],
    progress: [],
    expectedProgressRevision: "p1",
    currentProgressRevision: "p1",
  }), { allowed: false, reason: "empty-answer" });
});
