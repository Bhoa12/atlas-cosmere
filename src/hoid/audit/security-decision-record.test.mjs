import test from "node:test";
import assert from "node:assert/strict";
import {validateSecurityDecisionRecord,appendSecurityDecision} from "./security-decision-record.mjs";

const base={schemaVersion:1,eventId:"evt-1",requestId:"req-1",decision:"allow",policyVersion:"policy-1",progressRevision:"progress-7",evidenceIds:["ev-1"],attestationIds:["att-1"],createdAt:"2026-12-17T14:00:00.000Z",previousDigest:null,digest:"a".repeat(64)};
const digestPort={sha256:async()=> "b".repeat(64)};

test("accepts a metadata-only decision receipt",()=>assert.equal(validateSecurityDecisionRecord(base).valid,true));
test("rejects unknown fields so narrative payloads cannot enter the ledger",()=>assert.equal(validateSecurityDecisionRecord({...base,answerText:"secret"}).reason,"invalid_record_shape"));
test("rejects duplicate evidence references",()=>assert.equal(validateSecurityDecisionRecord({...base,evidenceIds:["ev-1","ev-1"]}).reason,"invalid_reference_list"));
test("rejects sparse reference arrays",()=>{const a=new Array(1);assert.equal(validateSecurityDecisionRecord({...base,evidenceIds:a}).reason,"invalid_reference_list");});
test("rejects accessors without invoking them",()=>{let called=false;const x={...base};Object.defineProperty(x,"decision",{enumerable:true,get(){called=true;return "allow";}});assert.equal(validateSecurityDecisionRecord(x).valid,false);assert.equal(called,false);});
test("rejects invalid chain digest",()=>assert.equal(validateSecurityDecisionRecord({...base,previousDigest:"bad"}).reason,"invalid_previous_digest"));
test("denies append when trusted ports are missing",async()=>assert.equal((await appendSecurityDecision({input:base})).reason,"missing_trusted_port"));
test("appends against the exact ledger head",async()=>{let saved;const store={readHead:async()=>({revision:"rev-1",digest:null}),appendIfHeadMatches:async x=>(saved=x,{appended:true,revision:"rev-2"})};const input={...base};delete input.schemaVersion;delete input.previousDigest;delete input.digest;const out=await appendSecurityDecision({input,store,digestPort});assert.equal(out.appended,true);assert.equal(saved.expectedRevision,"rev-1");assert.equal(saved.record.previousDigest,null);});
test("fails closed on compare-and-swap conflict",async()=>{const store={readHead:async()=>({revision:"rev-1",digest:null}),appendIfHeadMatches:async()=>({appended:false})};const input={...base};delete input.schemaVersion;delete input.previousDigest;delete input.digest;assert.equal((await appendSecurityDecision({input,store,digestPort})).reason,"ledger_head_conflict");});

test("rejects accessor-backed append input without invoking getters",async()=>{let called=false;const input={eventId:"evt-1",requestId:"req-1",decision:"allow",policyVersion:"policy-1",progressRevision:"progress-7",evidenceIds:[],attestationIds:[],createdAt:"2026-12-17T14:00:00.000Z"};Object.defineProperty(input,"decision",{enumerable:true,get(){called=true;return "allow";}});const store={readHead:async()=>({revision:"rev-1",digest:null}),appendIfHeadMatches:async()=>({appended:true,revision:"rev-2"})};assert.equal((await appendSecurityDecision({input,store,digestPort})).reason,"invalid_request_input");assert.equal(called,false);});
