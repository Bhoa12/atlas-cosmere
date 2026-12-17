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
test("rejects malformed append input before touching the ledger",async()=>{let reads=0;const input={eventId:"evt-1",requestId:"req-1",decision:"maybe",policyVersion:"policy-1",progressRevision:"progress-7",evidenceIds:[],attestationIds:[],createdAt:"2026-12-17T14:00:00.000Z"};const store={readHead:async()=>{reads++;return {revision:"rev-1",digest:null}},appendIfHeadMatches:async()=>({appended:true,revision:"rev-2"})};assert.equal((await appendSecurityDecision({input,store,digestPort})).reason,"invalid_request_input");assert.equal(reads,0);});
test("rejects reference arrays with executable extra properties",async()=>{let reads=0;const evidenceIds=["ev-1"];evidenceIds.toJSON=()=>["forged"];const input={eventId:"evt-1",requestId:"req-1",decision:"allow",policyVersion:"policy-1",progressRevision:"progress-7",evidenceIds,attestationIds:[],createdAt:"2026-12-17T14:00:00.000Z"};const store={readHead:async()=>{reads++;return {revision:"rev-1",digest:null}},appendIfHeadMatches:async()=>({appended:true,revision:"rev-2"})};assert.equal((await appendSecurityDecision({input,store,digestPort})).reason,"invalid_request_input");assert.equal(reads,0);});
test("detaches reference arrays before awaiting storage",async()=>{let release;let saved;const gate=new Promise(resolve=>{release=resolve});const input={eventId:"evt-1",requestId:"req-1",decision:"allow",policyVersion:"policy-1",progressRevision:"progress-7",evidenceIds:["ev-original"],attestationIds:[],createdAt:"2026-12-17T14:00:00.000Z"};const store={readHead:async()=>{await gate;return {revision:"rev-1",digest:null}},appendIfHeadMatches:async x=>(saved=x,{appended:true,revision:"rev-2"})};const pending=appendSecurityDecision({input,store,digestPort});input.evidenceIds[0]="ev-mutated";release();const out=await pending;assert.equal(out.appended,true);assert.deepEqual(saved.record.evidenceIds,["ev-original"]);});

test("rejects accessor-backed outer writer envelope without invoking getters",async()=>{
  let called=false, reads=0;
  const args={input:{},store:{readHead:async()=>{reads++;return {revision:"rev-1",digest:null}},appendIfHeadMatches:async()=>({appended:true,revision:"rev-2"})},digestPort};
  Object.defineProperty(args,"input",{enumerable:true,get(){called=true;return {};}});
  assert.equal((await appendSecurityDecision(args)).reason,"invalid_request_envelope");
  assert.equal(called,false);
  assert.equal(reads,0);
});
