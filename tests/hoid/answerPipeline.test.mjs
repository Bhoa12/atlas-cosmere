import test from "node:test";
import assert from "node:assert/strict";
import { createHoidAnswerPipeline } from "../../src/hoid/answerPipeline.mjs";

function harness(overrides = {}) {
  const events = [];
  const answer = { requestId: "r1", progressRevision: "p1", claims: [{ text: "supported", evidenceIds: ["e1"] }] };
  const ports = {
    resolveProgress: async () => ({ status: "confirmed", revision: "p1" }),
    retrieveEvidence: async () => [{ evidenceId: "e1" }],
    authorizeEvidence: async () => ({ allowed: true }),
    authorizeCrossWorkEvidence: async () => ({ allowed: true }),
    generate: async () => { events.push("generate"); return answer; },
    validateAnswer: async () => ({ ok: true, answer }),
    getCurrentContext: () => ({ requestId: "r1", progressRevision: "p1" }),
    publish: value => events.push(["publish", value]),
    ...overrides,
  };
  return { run: createHoidAnswerPipeline(ports), events, ports };
}

test("does not call generator when progress is unresolved", async () => {
  const h = harness({ resolveProgress: async () => ({ status: "unknown" }) });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "progress-unresolved" });
  assert.deepEqual(h.events, []);
});

test("filters evidence before generation and abstains if all are denied", async () => {
  const h = harness({ authorizeEvidence: async () => ({ allowed: false }) });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "spoiler-risk" });
  assert.deepEqual(h.events, []);
});

test("publishes only after validation and matching final context", async () => {
  const h = harness();
  assert.deepEqual(await h.run({}), { status: "published" });
  assert.equal(h.events[0], "generate");
  assert.equal(h.events[1][0], "publish");
});

test("rejects stale progress at publication boundary", async () => {
  const h = harness({ getCurrentContext: () => ({ requestId: "r1", progressRevision: "p2" }) });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "stale-answer" });
  assert.equal(h.events.includes("generate"), true);
  assert.equal(h.events.some(event => Array.isArray(event) && event[0] === "publish"), false);
});

test("does not publish structurally invalid provider output", async () => {
  const h = harness({ validateAnswer: async () => ({ ok: false }) });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "invalid-answer" });
  assert.equal(h.events.some(event => Array.isArray(event) && event[0] === "publish"), false);
});

test("honors cancellation before starting work", async () => {
  const h = harness();
  const controller = new AbortController();
  controller.abort();
  assert.deepEqual(await h.run({}, { signal: controller.signal }), { status: "abstained", reason: "cancelled" });
  assert.deepEqual(h.events, []);
});

test("fails closed when a dependency throws", async () => {
  const h = harness({ resolveProgress: async () => { throw new Error("synthetic"); } });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "pipeline-error" });
  assert.deepEqual(h.events, []);
});

test("fails closed when synchronous publication throws", async () => {
  const h = harness({ publish: () => { throw new Error("synthetic"); } });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "pipeline-error" });
});

test("rejects an asynchronous publisher adapter", async () => {
  const h = harness({ publish: async () => {} });
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "invalid-publisher" });
});
