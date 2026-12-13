import test from "node:test";
import assert from "node:assert/strict";
import { createHoidAnswerGateway } from "./answerGateway.mjs";

const published = {
  status: "published",
  answerId: "ans_123",
  text: "Respuesta verificada.",
  policyVersion: "spoiler-policy-1"
};
const response = (status, payload) => ({ status, json: async () => payload });
const make = (overrides = {}) => createHoidAnswerGateway({
  endpoint: "https://hoid.example.test",
  getAccessToken: async () => "session-token",
  fetchImpl: async () => response(200, published),
  ...overrides
});

test("requires HTTPS endpoint", () => {
  assert.throws(() => make({ endpoint: "http://hoid.test" }), /HTTPS/);
});
test("requires injected session and transport", () => {
  assert.throws(() => make({ getAccessToken: null }), /adapters/);
});
test("does not call API without authenticated session", async () => {
  let calls = 0;
  const gateway = make({ getAccessToken: async () => null, fetchImpl: async () => { calls++; } });
  assert.deepEqual(await gateway.ask("Pregunta"), { status: "abstain", code: "answer_unavailable" });
  assert.equal(calls, 0);
});
test("sends only the question and server session, never client progress", async () => {
  let request;
  const gateway = make({ fetchImpl: async (url, init) => { request = { url, init }; return response(200, published); } });
  await gateway.ask("¿Qué significa esto?");
  assert.equal(request.url, "https://hoid.example.test/v1/hoid/answers");
  assert.equal(request.init.headers.Authorization, "Bearer session-token");
  assert.deepEqual(JSON.parse(request.init.body), { question: "¿Qué significa esto?" });
});
test("renders only server-confirmed published answers", async () => {
  assert.deepEqual(await make().ask("Pregunta"), {
    status: "published", answerId: "ans_123", text: "Respuesta verificada.", policyVersion: "spoiler-policy-1"
  });
});
test("rejects draft or unapproved model output", async () => {
  const gateway = make({ fetchImpl: async () => response(200, { status: "draft", text: "borrador" }) });
  assert.equal((await gateway.ask("Pregunta")).status, "abstain");
});
test("abstains on transport, HTTP and parsing failures", async () => {
  for (const fetchImpl of [
    async () => { throw new Error("network"); },
    async () => response(503, published),
    async () => ({ status: 200, json: async () => { throw new Error("bad json"); } })
  ]) {
    assert.equal((await make({ fetchImpl }).ask("Pregunta")).status, "abstain");
  }
});
test("rejects empty and oversized questions before network access", async () => {
  let calls = 0;
  const gateway = make({ fetchImpl: async () => { calls++; return response(200, published); } });
  assert.equal((await gateway.ask("  ")).status, "abstain");
  assert.equal((await gateway.ask("x".repeat(8001))).status, "abstain");
  assert.equal(calls, 0);
});
