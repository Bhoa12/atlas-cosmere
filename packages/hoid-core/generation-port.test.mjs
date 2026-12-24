import test from "node:test";
import assert from "node:assert/strict";
import { generateCandidate } from "./generation-port.mjs";

const request = () => ({
  requestId: "req-1", inputDigest: "sha256:prompt",
  prompt: "Synthetic authorized prompt.", responseFormat: "hoid-answer-v1",
  maxOutputTokens: 512
});
const response = () => ({
  text: "Synthetic candidate.", finishReason: "stop",
  usage: { inputTokens: 20, outputTokens: 8 }
});
const port = (result = response()) => ({ async generate() { return result; } });

test("normalizes a provider response to the vendor-neutral result contract", async () => {
  const result = await generateCandidate({ port: port(), request: request() });
  assert.deepEqual(result, {
    text: "Synthetic candidate.", finishReason: "stop",
    usage: { inputTokens: 20, outputTokens: 8 }
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.usage), true);
});

test("passes an immutable validated request to the adapter", async () => {
  let received;
  await generateCandidate({
    request: request(),
    port: { async generate(value) { received = value; return response(); } }
  });
  assert.equal(Object.isFrozen(received), true);
  assert.equal(received.prompt, "Synthetic authorized prompt.");
});

test("rejects malformed requests before invoking the provider", async () => {
  let called = false;
  const adapter = { async generate() { called = true; return response(); } };
  for (const changed of [
    { ...request(), maxOutputTokens: 0 },
    { ...request(), unexpected: true },
    { ...request(), prompt: "" }
  ]) {
    await assert.rejects(generateCandidate({ port: adapter, request: changed }), /invalid_generation_request/);
  }
  assert.equal(called, false);
});

test("rejects accessor-backed request fields without invoking the getter", async () => {
  let invoked = false;
  const hostile = request();
  Object.defineProperty(hostile, "prompt", {
    enumerable: true, get() { invoked = true; return "synthetic"; }
  });
  await assert.rejects(generateCandidate({ port: port(), request: hostile }), /invalid_generation_request/);
  assert.equal(invoked, false);
});

test("rejects provider-specific extra response fields", async () => {
  await assert.rejects(generateCandidate({
    port: port({ ...response(), vendorPayload: { secret: true } }),
    request: request()
  }), /invalid_generation_response/);
});

test("rejects invalid finish reasons, empty text, and malformed usage", async () => {
  for (const changed of [
    { ...response(), finishReason: "unknown" },
    { ...response(), text: " " },
    { ...response(), usage: { inputTokens: -1, outputTokens: 1 } }
  ]) {
    await assert.rejects(generateCandidate({ port: port(changed), request: request() }), /invalid_generation_response/);
  }
});

test("does not expose raw provider exceptions", async () => {
  const adapter = { async generate() { throw new Error("vendor account secret"); } };
  await assert.rejects(
    generateCandidate({ port: adapter, request: request() }),
    error => error.message === "generation_provider_failed" && !error.message.includes("secret")
  );
});

test("rejects invalid adapters and accessor-backed response usage", async () => {
  await assert.rejects(generateCandidate({ port: {}, request: request() }), /invalid_generation_port/);
  const usage = { inputTokens: 1, outputTokens: 2 };
  Object.defineProperty(usage, "inputTokens", { enumerable: true, get() { throw new Error("called"); } });
  await assert.rejects(generateCandidate({
    port: port({ ...response(), usage }), request: request()
  }), /invalid_generation_response/);
});
