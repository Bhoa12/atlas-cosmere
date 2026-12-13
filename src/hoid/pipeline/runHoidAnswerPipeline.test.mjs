import test from "node:test";
import assert from "node:assert/strict";
import { runHoidAnswerPipeline } from "./runHoidAnswerPipeline.mjs";

const base = () => {
  const calls = [];
  return { calls,
    authenticate: async () => ({ status: "authenticated", readerId: "server-reader" }),
    readProgress: async ({readerId}) => { calls.push(["progress", readerId]); return {status:"verified",revision:"r1"}; },
    retrieveEvidence: async () => [{id:"e1"}],
    validateEvidenceLinks: async () => ({status:"links_valid"}),
    assessClaimSupport: async () => ({status:"supported"}),
    authorizeSpoilers: async () => ({status:"allow"}),
    generateDraft: async () => "Synthetic answer",
    publishAtomically: async args => { calls.push(["publish",args.readerId,args.expectedProgressRevision]); return {status:"published",answerId:"a1"}; }
  };
};
const request = { readerId:"attacker-controlled", workIds:["work-a","work-b"], idempotencyKey:"req-1" };

test("uses authenticated identity, not readerId supplied by request", async () => {
  const a=base(); const result=await runHoidAnswerPipeline(request,a);
  assert.deepEqual(result,{status:"published",answerId:"a1"});
  assert.deepEqual(a.calls,[["progress","server-reader"],["progress","server-reader"],["publish","server-reader","r1"]]);
});
test("blocks before progress access when authentication fails", async () => {
  const a=base(); a.authenticate=async()=>({status:"anonymous"});
  assert.deepEqual(await runHoidAnswerPipeline(request,a),{status:"abstain",reason:"authentication_failed"});
  assert.equal(a.calls.length,0);
});
test("does not generate or publish when spoiler gate denies", async () => {
  const a=base(); a.authorizeSpoilers=async()=>({status:"deny"});
  assert.deepEqual(await runHoidAnswerPipeline(request,a),{status:"abstain",reason:"spoiler_not_authorized"});
});
test("discards draft when progress revision changes", async () => {
  const a=base(); let n=0;
  a.readProgress=async()=>({status:"verified",revision:++n===1?"r1":"r2"});
  assert.deepEqual(await runHoidAnswerPipeline(request,a),{status:"abstain",reason:"progress_changed"});
  assert.equal(a.calls.length,0);
});
test("requires atomic publication confirmation", async () => {
  const a=base(); a.publishAtomically=async()=>({status:"unknown"});
  assert.deepEqual(await runHoidAnswerPipeline(request,a),{status:"abstain",reason:"publication_not_confirmed"});
});
test("fails closed when any required adapter is absent", async () => {
  const a=base(); delete a.publishAtomically;
  assert.deepEqual(await runHoidAnswerPipeline(request,a),{status:"abstain",reason:"missing_adapter"});
});
test("never exposes draft or provider errors on failure", async () => {
  const a=base(); a.generateDraft=async()=>{throw new Error("sensitive provider detail");};
  const result=await runHoidAnswerPipeline(request,a);
  assert.deepEqual(result,{status:"abstain",reason:"generation_failed"});
  assert.equal(JSON.stringify(result).includes("sensitive"),false);
});
