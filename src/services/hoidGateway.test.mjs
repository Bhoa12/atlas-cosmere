import test from "node:test";
import assert from "node:assert/strict";
import { askHoid, HoidGatewayError } from "./hoidGateway.mjs";

const endpoint = "https://hoid.example.test";

test("fails closed when the backend is not configured", async () => {
  await assert.rejects(
    askHoid({ message: "¿Quién es Hoid?", accessToken: "token" }),
    (error) => error instanceof HoidGatewayError && error.code === "BACKEND_NOT_CONFIGURED"
  );
});

test("requires an authenticated session", async () => {
  await assert.rejects(
    askHoid({ message: "Pregunta", endpoint }),
    (error) => error.code === "AUTH_REQUIRED"
  );
});

test("sends only the question and bearer token, never client progress", async () => {
  let captured;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    return { ok: true, json: async () => ({
      answer: "Respuesta segura",
      citations: [],
      progressRevision: "rev-7",
      spoilerAuthorization: "passed"
    }) };
  };
  const result = await askHoid({ message: "  Pregunta  ", endpoint, accessToken: "session-token", fetchImpl });
  assert.equal(captured.url, endpoint + "/v1/hoid/answers");
  assert.equal(captured.init.headers.Authorization, "Bearer session-token");
  assert.deepEqual(JSON.parse(captured.init.body), { message: "Pregunta" });
  assert.equal(result.answer, "Respuesta segura");
});

test("rejects a response without spoiler authorization", async () => {
  await assert.rejects(
    askHoid({
      message: "Pregunta", endpoint, accessToken: "token",
      fetchImpl: async () => ({ ok: true, json: async () => ({
        answer: "No verificable", citations: [], progressRevision: "rev-1"
      }) })
    }),
    (error) => error.code === "UNVERIFIED_RESPONSE"
  );
});

test("rejects non-success server responses without fallback", async () => {
  await assert.rejects(
    askHoid({ message: "Pregunta", endpoint, accessToken: "token", fetchImpl: async () => ({ ok: false }) }),
    (error) => error.code === "SERVER_REJECTED"
  );
});
