import test from "node:test";
import assert from "node:assert/strict";
import { publishAnswerAtomically } from "./answer-publication-transaction.mjs";
const snapshot = (overrides = {}) => ({ revision:"r7", workId:"mistborn-final-empire", editionId:"ed-es-1", maxUnitOrder:12, authorized:true, ...overrides });
const answer = { citations:[{ evidenceId:"ev-1", workId:"mistborn-final-empire", editionId:"ed-es-1", unitOrder:4 }] };
const scope = { workId:"mistborn-final-empire", editionId:"ed-es-1" };
function port(after=snapshot(), options={}) {
  const events=[];
  return { events, transaction:{ async run(work) {
    events.push("begin");
    const result=await work({
      async readAuthorizationSnapshot(){ events.push("read"); if(options.readFails) throw Error("read"); return after; },
      async insertPublishedAnswer(row){ events.push("insert"); if(options.insertFails) throw Error("insert"); events.push(row.idempotencyKey); }
    });
    events.push("commit"); if(options.commitFails) throw Error("commit"); return result;
  }}};
}
const invoke=(p,before=snapshot(),idempotencyKey="hoid-request-0001")=>publishAnswerAtomically({transaction:p.transaction,before,answer,scope,idempotencyKey});
test("reads authorization and inserts idempotency key inside one committed transaction",async()=>{const p=port();assert.deepEqual(await invoke(p),{published:true,reason:"committed"});assert.deepEqual(p.events,["begin","read","insert","hoid-request-0001","commit"]);});
test("rejects progress drift without inserting",async()=>{const p=port(snapshot({revision:"r8"}));assert.equal((await invoke(p)).reason,"snapshot-changed");assert.equal(p.events.includes("insert"),false);});
test("rejects revoked authorization without inserting",async()=>{const p=port(snapshot({authorized:false}));assert.equal((await invoke(p)).reason,"authorization-denied");assert.equal(p.events.includes("insert"),false);});
test("rejects citations beyond current progress",async()=>{const boundary=snapshot({maxUnitOrder:3});const p=port(boundary);assert.equal((await invoke(p,boundary)).reason,"citation-outside-boundary");assert.equal(p.events.includes("insert"),false);});
test("fails closed on insert failure",async()=>{assert.deepEqual(await invoke(port(snapshot(),{insertFails:true})),{published:false,reason:"transaction-failed"});});
test("fails closed on commit failure",async()=>{assert.deepEqual(await invoke(port(snapshot(),{commitFails:true})),{published:false,reason:"transaction-failed"});});
test("fails closed on final progress read failure",async()=>{assert.deepEqual(await invoke(port(snapshot(),{readFails:true})),{published:false,reason:"transaction-failed"});});
test("rejects incomplete transaction context",async()=>{const transaction={async run(work){return work({});}};assert.equal((await publishAnswerAtomically({transaction,before:snapshot(),answer,scope,idempotencyKey:"hoid-request-0001"})).reason,"invalid-transaction-context");});
test("rejects invalid transaction adapter",async()=>{assert.deepEqual(await publishAnswerAtomically({transaction:{},before:snapshot(),answer,scope,idempotencyKey:"hoid-request-0001"}),{published:false,reason:"invalid-transaction-port"});});
test("rejects short idempotency keys",async()=>{const p=port();assert.deepEqual(await invoke(p,snapshot(),"short"),{published:false,reason:"invalid-transaction-port"});});
