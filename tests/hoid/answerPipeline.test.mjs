import test from "node:test";
import assert from "node:assert/strict";
import { createHoidAnswerPipeline } from "../../src/hoid/answerPipeline.mjs";

const request = { requestId: "r1" };
function harness(overrides = {}) {
  const events = [];
  const answer = { requestId: "r1", progressRevision: "p1", claims: [{ text: "synthetic", evidenceIds: ["e1"] }] };
  const ports = {
    resolveProgress: async () => ({ status: "confirmed", revision: "p1" }),
    retrieveEvidence: async () => [{ evidenceId: "e1" }],
    authorizeEvidence: async () => ({ allowed: true }),
    authorizeCrossWorkEvidence: async () => ({ allowed: true }),
    generate: async () => { events.push("generate"); return answer; },
    validateAnswer: async () => ({ ok: true, answer }),
    compareAndPublish: ({ answer: value, expected }) => {
      events.push(["compareAndPublish", value, expected]);
      return { status: "published" };
    },
    ...overrides,
  };
  return { run: createHoidAnswerPipeline(ports), events, ports };
}

test("abstains before generation when progress is unresolved", async () => {
  const h = harness({ resolveProgress: async () => ({ status: "unknown" }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "progress-unresolved" });
  assert.deepEqual(h.events, []);
});

test("filters evidence before generation and abstains if all are denied", async () => {
  const h = harness({ authorizeEvidence: async () => ({ allowed: false }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "spoiler-risk" });
  assert.deepEqual(h.events, []);
});

test("publishes through atomic compare-and-publish after validation", async () => {
  const h = harness();
  assert.deepEqual(await h.run(request), { status: "published" });
  assert.equal(h.events[0], "generate");
  assert.equal(h.events[1][0], "compareAndPublish");
  assert.deepEqual(h.events[1][2], { requestId: "r1", progressRevision: "p1" });
});

test("does not publish when the host reports a stale compare token", async () => {
  const h = harness({ compareAndPublish: () => ({ status: "stale" }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "stale-answer" });
});

test("fails closed when atomic publication is rejected", async () => {
  const h = harness({ compareAndPublish: () => ({ status: "rejected" }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "publication-rejected" });
});

test("binds answer to invocation request ID", async () => {
  const h = harness({ validateAnswer: async () => ({
    ok: true, answer: { requestId: "r2", progressRevision: "p1" }
  }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "stale-answer" });
  assert.equal(h.events.some(event => Array.isArray(event) && event[0] === "compareAndPublish"), false);
});

test("binds answer to the exact progress revision", async () => {
  const h = harness({ validateAnswer: async () => ({
    ok: true, answer: { requestId: "r1", progressRevision: "p2" }
  }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "stale-answer" });
  assert.equal(h.events.some(event => Array.isArray(event) && event[0] === "compareAndPublish"), false);
});

test("rejects structurally invalid output", async () => {
  const h = harness({ validateAnswer: async () => ({ ok: false }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "invalid-answer" });
});

test("contains dependency exceptions as fail-closed abstentions", async () => {
  const h = harness({ retrieveEvidence: async () => { throw new Error("synthetic"); } });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "pipeline-failure" });
  assert.equal(h.events.includes("generate"), false);
});

test("rejects asynchronous atomic publishers", async () => {
  const h = harness({ compareAndPublish: async () => ({ status: "published" }) });
  assert.deepEqual(await h.run(request), { status: "abstained", reason: "async-publisher-not-supported" });
});

test("honors cancellation before starting work", async () => {
  const h = harness();
  const controller = new AbortController();
  controller.abort();
  assert.deepEqual(await h.run(request, { signal: controller.signal }), { status: "abstained", reason: "cancelled" });
  assert.deepEqual(h.events, []);
});

test("rejects requests without a stable request ID", async () => {
  const h = harness();
  assert.deepEqual(await h.run({}), { status: "abstained", reason: "invalid-request" });
  assert.deepEqual(h.events, []);
});

test("uses a stable top-level request snapshot across asynchronous ports", async () => {
  const mutableRequest = { requestId: "r1", query: "original" };
  let generatedQuery;
  const h = harness({
    retrieveEvidence: async () => {
      mutableRequest.query = "mutated";
      return [{ evidenceId: "e1" }];
    },
    generate: async ({ request: invocation }) => {
      generatedQuery = invocation.query;
      return { requestId: "r1", progressRevision: "p1", claims: [] };
    },
  });
  assert.deepEqual(await h.run(mutableRequest), { status: "published" });
  assert.equal(generatedQuery, "original");
});

test("deep snapshots nested request data before the first async boundary", async () => {
  const mutableRequest = { requestId: "r1", query: { text: "original", filters: ["safe"] } };
  let observed;
  const h = harness({
    resolveProgress: async () => {
      mutableRequest.query.text = "mutated";
      mutableRequest.query.filters.push("future");
      return { status: "confirmed", revision: "p1", detail: { unitOrdinal: 3 } };
    },
    retrieveEvidence: async (invocation, progress) => {
      observed = { query: invocation.query, progress };
      assert.ok(Object.isFrozen(invocation.query));
      assert.ok(Object.isFrozen(invocation.query.filters));
      assert.ok(Object.isFrozen(progress.detail));
      return [{ evidenceId: "e1" }];
    },
    generate: async ({ request: invocation }) => ({
      requestId: "r1", progressRevision: "p1", claims: [], queryText: invocation.query.text,
    }),
    validateAnswer: async () => ({ ok: true, answer: { requestId: "r1", progressRevision: "p1" } }),
  });
  assert.deepEqual(await h.run(mutableRequest), { status: "published" });
  assert.equal(observed.query.text, "original");
  assert.deepEqual(observed.query.filters, ["safe"]);
});
