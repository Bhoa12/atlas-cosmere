import test from "node:test";
import assert from "node:assert/strict";
import { runHoidAnswerPipeline } from "./runHoidAnswerPipeline.mjs";

const good = () => ({
  readProgress: async () => ({ status: "verified", revision: "r1" }),
  retrieveEvidence: async () => [{ id: "e1" }],
  validateEvidenceLinks: async () => ({ status: "links_valid" }),
  assessClaimSupport: async () => ({ status: "supported" }),
  authorizeSpoilers: async () => ({ status: "allow" }),
  generateDraft: async () => "A cautious answer.",
  validateGeneratedDraft: async () => ({ status: "safe_and_supported" })
});

test("runs gates in order and validates the exact generated draft before returning it", async () => {
  const calls = [];
  const adapters = good();
  for (const key of ["retrieveEvidence", "validateEvidenceLinks", "assessClaimSupport", "authorizeSpoilers", "generateDraft", "validateGeneratedDraft"]) {
    const original = adapters[key];
    adapters[key] = async (...args) => { calls.push(key); return original(...args); };
  }
  const result = await runHoidAnswerPipeline({ readerId: "r", workId: "w" }, adapters);
  assert.equal(result.status, "ready_for_host_publication");
  assert.deepEqual(calls, ["retrieveEvidence", "validateEvidenceLinks", "assessClaimSupport", "authorizeSpoilers", "generateDraft", "validateGeneratedDraft"]);
});

test("fails closed and never generates when spoiler authorization fails", async () => {
  const adapters = good();
  adapters.authorizeSpoilers = async () => ({ status: "deny_spoiler" });
  adapters.generateDraft = async () => { throw new Error("must not run"); };
  const result = await runHoidAnswerPipeline({ readerId: "r", workId: "w" }, adapters);
  assert.deepEqual(result, { status: "abstain", reason: "spoiler_not_authorized" });
});

test("rejects a generated draft that fails its own spoiler/support check", async () => {
  const adapters = good();
  adapters.validateGeneratedDraft = async ({ draft }) => {
    assert.equal(draft, "A cautious answer.");
    return { status: "spoiler_detected" };
  };
  const result = await runHoidAnswerPipeline({ readerId: "r", workId: "w" }, adapters);
  assert.deepEqual(result, { status: "abstain", reason: "final_draft_unverified" });
  assert.equal(Object.hasOwn(result, "draft"), false);
});

test("discards generated draft if progress changes during generation or final validation", async () => {
  let reads = 0;
  const adapters = good();
  adapters.readProgress = async () => ({ status: "verified", revision: ++reads === 1 ? "r1" : "r2" });
  const result = await runHoidAnswerPipeline({ readerId: "r", workId: "w" }, adapters);
  assert.deepEqual(result, { status: "abstain", reason: "progress_changed" });
  assert.equal(Object.hasOwn(result, "draft"), false);
});

test("does not generate when evidence is absent", async () => {
  const adapters = good();
  adapters.retrieveEvidence = async () => [];
  adapters.generateDraft = async () => { throw new Error("must not run"); };
  const result = await runHoidAnswerPipeline({ readerId: "r", workId: "w" }, adapters);
  assert.deepEqual(result, { status: "abstain", reason: "no_evidence" });
});
