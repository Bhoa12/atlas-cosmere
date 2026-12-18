import test from "node:test";
import assert from "node:assert/strict";
import { createHoidAnswerService } from "./trusted-answer-service.mjs";

function makePorts(overrides = {}) {
  return {
    authenticateSession: async () => ({ principalId: "reader-1" }),
    getAuthenticatedProgress: async () => ({ revision: "p1", byWork: {
      "mistborn-1": { editionId: "ed-1", throughChapter: 3 },
    }}),
    retrieveCandidates: async () => ({
      authorizationInput: {
        claims: [{ id: "claim-1", kind: "fact", evidenceIds: ["evidence-1"] }],
        evidenceRecords: [{
          id: "evidence-1",
          sourceUnits: [{ workId: "mistborn-1", editionId: "ed-1", chapterOrdinal: 2 }],
        }],
      },
      evidencePayloadById: { "evidence-1": { opaqueHandle: "opaque-evidence-handle" } },
    }),
    generateDraft: async () => ({
      answer: "Respuesta respaldada.",
      claims: [{ id: "claim-1", evidenceIds: ["evidence-1"] }],
    }),
    validateDraft: async () => ({ allowed: true }),
    publishIfProgressUnchanged: async () => ({ published: true, answerId: "answer-1" }),
    ...overrides,
  };
}

const request = (extra = {}) => ({ sessionHandle: "opaque-session", question: "¿Qué se ha explicado?", ...extra });

test("uses server-captured ports and publishes a valid answer", async () => {
  const handler = createHoidAnswerService(makePorts());
  const result = await handler(request());
  assert.equal(result.status, "published");
  assert.equal(result.answerId, "answer-1");
});

test("caller cannot inject or replace any runtime port", async () => {
  let attackerCalled = false;
  const handler = createHoidAnswerService(makePorts());
  const result = await handler(request({ ports: {
    authenticateSession: async () => { attackerCalled = true; return { principalId: "attacker" }; },
  }}));
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "INVALID_REQUEST");
  assert.equal(attackerCalled, false);
});

test("caller cannot inject a different question context or publication adapter", async () => {
  let attackerCalled = false;
  const handler = createHoidAnswerService(makePorts());
  const result = await handler(request({
    progress: { byWork: { future_book: { throughChapter: 999 } } },
    publishIfProgressUnchanged: async () => { attackerCalled = true; return { published: true }; },
  }));
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "INVALID_REQUEST");
  assert.equal(attackerCalled, false);
});

test("captures adapter references at composition time", async () => {
  let originalCalled = false;
  let replacementCalled = false;
  const ports = makePorts({
    authenticateSession: async () => { originalCalled = true; return { principalId: "reader-1" }; },
  });
  const handler = createHoidAnswerService(ports);
  ports.authenticateSession = async () => { replacementCalled = true; return { principalId: "attacker" }; };
  const result = await handler(request());
  assert.equal(result.status, "published");
  assert.equal(originalCalled, true);
  assert.equal(replacementCalled, false);
});

test("rejects accessor-backed requests without invoking getters", async () => {
  let invoked = false;
  const input = { question: "Pregunta" };
  Object.defineProperty(input, "sessionHandle", {
    enumerable: true, get() { invoked = true; return "opaque-session"; },
  });
  const result = await createHoidAnswerService(makePorts())(input);
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "INVALID_REQUEST");
  assert.equal(invoked, false);
});

test("rejects malformed server composition", async () => {
  const result = await createHoidAnswerService({ authenticateSession: async () => ({}) })(request());
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "MISSING_RUNTIME_PORT");
});
