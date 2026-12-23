import test from "node:test";
import assert from "node:assert/strict";
import { executePolicyPipeline } from "./policy-pipeline.mjs";
function fixture(overrides = {}) {
  const calls = [];
  const ports = {
    async resolveContext() { calls.push("context"); return { scope: { readerId: "r1", workId: "w1", editionId: "e1" }, snapshot: { progressRevision: "p1" }, retrievalPlan: { mode: "in_book" } }; },
    async authorizeRetrieval() { calls.push("authorize"); return { allowed: true, evidenceHandles: ["opaque-1"], policyRevision: "policy-1" }; },
    async generate() { calls.push("generate"); return { candidate: "synthetic answer", providerId: "fake" }; },
    async verify() { calls.push("verify"); return { approved: true, claimSetRevision: "claims-1" }; },
    async publish() { calls.push("publish"); return { committed: true, publicationId: "pub-1" }; },
    ...overrides
  };
  return { calls, ports, request: { readerSession: { id: "s1" }, intent: { mode: "in_book", workId: "w1", editionId: "e1" }, question: "Explain this chapter." } };
}
test("executes ordered stages and returns publication metadata only", async () => {
 const f=fixture(); const r=await executePolicyPipeline(f.request,f.ports);
 assert.deepEqual(f.calls,["context","authorize","generate","verify","publish"]); assert.deepEqual(r,{ok:true,publicationId:"pub-1"});
});
test("does not generate after retrieval denial", async () => {
 const f=fixture({async authorizeRetrieval(){f.calls.push("authorize");return {allowed:false,evidenceHandles:[],policyRevision:"p"};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"RETRIEVAL_DENIED"); assert.deepEqual(f.calls,["context","authorize"]);
});
test("does not publish unverified drafts", async () => {
 const f=fixture({async verify(){f.calls.push("verify");return {approved:false,claimSetRevision:"c"};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"VERIFICATION_DENIED"); assert.deepEqual(f.calls,["context","authorize","generate","verify"]);
});
test("fails closed on dependency errors", async () => {
 const f=fixture({async resolveContext(){throw new Error("private diagnostic");}});
 assert.deepEqual(await executePolicyPipeline(f.request,f.ports),{ok:false,code:"PIPELINE_DEPENDENCY_FAILURE"});
});
test("rejects extra request fields", async () => {
 const f=fixture(); f.request.extra=true; const r=await executePolicyPipeline(f.request,f.ports);
 assert.equal(r.code,"INVALID_REQUEST"); assert.deepEqual(f.calls,[]);
});
test("never returns candidate text after publication denial", async () => {
 const f=fixture({async publish(){f.calls.push("publish");return {committed:false,publicationId:""};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.deepEqual(r,{ok:false,code:"PUBLICATION_DENIED"});
 assert.equal(JSON.stringify(r).includes("synthetic answer"),false);
});
test("rejects sparse evidence handle arrays before generation", async () => {
 const f=fixture({async authorizeRetrieval(){f.calls.push("authorize");const handles=[];handles.length=1;return {allowed:true,evidenceHandles:handles,policyRevision:"p"};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"RETRIEVAL_DENIED"); assert.deepEqual(f.calls,["context","authorize"]);
});
test("rejects accessor-backed request fields without invoking them", async () => {
 const f=fixture(); let invoked=false;
 Object.defineProperty(f.request,"question",{enumerable:true,get(){invoked=true;return "secret";}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"INVALID_REQUEST"); assert.equal(invoked,false); assert.deepEqual(f.calls,[]);
});
test("rejects a resolved context for a different work or edition", async () => {
 const f=fixture({async resolveContext(){f.calls.push("context");return {scope:{readerId:"r1",workId:"other",editionId:"e1"},snapshot:{progressRevision:"p1"},retrievalPlan:{mode:"in_book"}};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"CONTEXT_SCOPE_MISMATCH"); assert.deepEqual(f.calls,["context"]);
});
test("rejects a retrieval plan whose mode differs from the explicit intent", async () => {
 const f=fixture({async resolveContext(){f.calls.push("context");return {scope:{readerId:"r1",workId:"w1",editionId:"e1"},snapshot:{progressRevision:"p1"},retrievalPlan:{mode:"external_cosmere"}};}});
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"CONTEXT_DENIED"); assert.deepEqual(f.calls,["context"]);
});
test("rejects unknown answer modes before resolving context", async () => {
 const f=fixture(); f.request.intent.mode="unrestricted";
 const r=await executePolicyPipeline(f.request,f.ports); assert.equal(r.code,"INVALID_REQUEST"); assert.deepEqual(f.calls,[]);
});
