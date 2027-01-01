import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";

// PR #850 is intentionally not imported from another branch. This harness
// activates only when its module becomes part of the checked-out tree.
let generateCandidate;
let dependencyAvailable = true;
try {
  await access(new URL("./generation-port.mjs", import.meta.url));
  ({ generateCandidate } = await import("./generation-port.mjs"));
} catch {
  dependencyAvailable = false;
}

const request = () => ({
  requestId: "contract-request",
  inputDigest: "sha256:synthetic",
  prompt: "Synthetic authorized prompt.",
  responseFormat: "hoid-answer-v1",
  maxOutputTokens: 64
});
const adapter = { async generate() {
  return { text: "Synthetic candidate.", finishReason: "stop",
    usage: { inputTokens: 1, outputTokens: 1 } };
} };

test("PR #850 dependency is available before its adversarial boundary tests run",
  { skip: dependencyAvailable ? false : "PR #850 generation-port.mjs is not present on main; dependency remains unmerged" },
  async () => {
    assert.equal(typeof generateCandidate, "function");
  });

test("rejects accessor-backed outer envelopes without invoking getters",
  { skip: dependencyAvailable ? false : "PR #850 is an unmerged dependency" },
  async () => {
    let invoked = false;
    const envelope = { request: request() };
    Object.defineProperty(envelope, "port", {
      enumerable: true,
      get() { invoked = true; throw new Error("outer-envelope-secret"); }
    });
    await assert.rejects(
      generateCandidate(envelope),
      error => error instanceof Error && error.message === "invalid_generation_envelope"
    );
    assert.equal(invoked, false);
  });

test("rejects accessor-backed provider methods without invoking getters",
  { skip: dependencyAvailable ? false : "PR #850 is an unmerged dependency" },
  async () => {
    let invoked = false;
    const hostilePort = {};
    Object.defineProperty(hostilePort, "generate", {
      enumerable: true,
      get() { invoked = true; throw new Error("provider-port-secret"); }
    });
    await assert.rejects(
      generateCandidate({ port: hostilePort, request: request() }),
      error => error instanceof Error && error.message === "invalid_generation_port"
    );
    assert.equal(invoked, false);
  });

test("normalizes proxy reflection failures instead of leaking trap errors",
  { skip: dependencyAvailable ? false : "PR #850 is an unmerged dependency" },
  async () => {
    const hostileRequest = new Proxy(request(), {
      getPrototypeOf() { throw new Error("reflection-secret"); }
    });
    await assert.rejects(
      generateCandidate({ port: adapter, request: hostileRequest }),
      error => error instanceof Error && error.message === "invalid_generation_request"
    );
  });
