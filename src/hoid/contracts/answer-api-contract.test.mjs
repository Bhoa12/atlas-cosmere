import test from "node:test";
import assert from "node:assert/strict";
import {
  parseHoidAnswerRequest,
  validateHoidAnswerResponse
} from "./answer-api-contract.mjs";

const citation = {
  evidenceId: "e-1",
  sourceId: "source-1",
  workId: "work-1",
  editionId: "edition-es",
  unitId: "chapter-4"
};

test("accepts a message-only request", () => {
  const result = parseHoidAnswerRequest({ message: "  ¿Qué significa esto?  " });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { message: "¿Qué significa esto?" });
});

test("rejects client-supplied progress, edition and spoiler flags", () => {
  for (const extra of [
    { progress: { completedThrough: 999 } },
    { workId: "work-1" },
    { editionId: "edition-es" },
    { spoilerAuthorization: true }
  ]) {
    assert.equal(parseHoidAnswerRequest({ message: "Pregunta", ...extra }).ok, false);
  }
});

test("rejects empty, oversized and malformed requests", () => {
  assert.equal(parseHoidAnswerRequest(null).code, "INVALID_REQUEST");
  assert.equal(parseHoidAnswerRequest({ message: " " }).code, "INVALID_MESSAGE");
  assert.equal(parseHoidAnswerRequest({ message: "x".repeat(12001) }).code, "INVALID_MESSAGE");
});

test("accepts a fully grounded server response envelope", () => {
  const result = validateHoidAnswerResponse({
    answer: "Explicación respaldada.",
    citations: [citation],
    progressRevision: "rev-7",
    spoilerAuthorization: "passed"
  });
  assert.equal(result.ok, true);
  assert.equal(Object.isFrozen(result.value.citations), true);
});

test("rejects missing citations or progress revision", () => {
  assert.equal(validateHoidAnswerResponse({
    answer: "Respuesta", citations: [], progressRevision: "rev-1", spoilerAuthorization: "passed"
  }).code, "INVALID_CITATIONS");
  assert.equal(validateHoidAnswerResponse({
    answer: "Respuesta", citations: [citation], spoilerAuthorization: "passed"
  }).code, "MISSING_PROGRESS_REVISION");
});

test("rejects any response without explicit successful spoiler authorization", () => {
  for (const value of [undefined, false, "pending", "failed"]) {
    assert.equal(validateHoidAnswerResponse({
      answer: "Respuesta",
      citations: [citation],
      progressRevision: "rev-1",
      spoilerAuthorization: value
    }).code, "SPOILER_AUTHORIZATION_NOT_PASSED");
  }
});

test("rejects incomplete or duplicate citations", () => {
  assert.equal(validateHoidAnswerResponse({
    answer: "Respuesta",
    citations: [{ evidenceId: "e-1" }],
    progressRevision: "rev-1",
    spoilerAuthorization: "passed"
  }).code, "INVALID_CITATIONS");
  assert.equal(validateHoidAnswerResponse({
    answer: "Respuesta",
    citations: [citation, citation],
    progressRevision: "rev-1",
    spoilerAuthorization: "passed"
  }).code, "DUPLICATE_CITATIONS");
});

test("does not execute accessor properties", () => {
  let invoked = false;
  const hostile = {};
  Object.defineProperty(hostile, "message", {
    enumerable: true,
    get() { invoked = true; return "Pregunta"; }
  });
  assert.equal(parseHoidAnswerRequest(hostile).code, "INVALID_MESSAGE");
  assert.equal(invoked, false);
});

test("does not mutate caller-owned objects", () => {
  const input = {
    answer: "Respuesta",
    citations: [{ ...citation }],
    progressRevision: "rev-1",
    spoilerAuthorization: "passed"
  };
  const before = JSON.stringify(input);
  validateHoidAnswerResponse(input);
  assert.equal(JSON.stringify(input), before);
});
