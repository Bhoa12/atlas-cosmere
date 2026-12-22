import test from "node:test";
import assert from "node:assert/strict";
import { retrieveAuthorizedEvidenceHandles } from "./authorized-evidence-repository.mjs";
function fixture(overrides={}) {
 const source={source_id:"private-edition-a",source_kind:"private_edition",work_ids:["mistborn-final-empire"],edition_ids:["edition-es-a"],spoiler_scope:"work_specific",spoiler_level:"minor",admission_state:"approved",lineage_ids:[],policy_version:"policy-v1",max_reading_unit:8};
 const registry=new Map([[source.source_id,source]]), evidenceIndex=new Map([[source.source_id,["ev-001","ev-002"]]]), calls=[];
 const store={async readSourceHandles(args){calls.push(args);return {revision:"index-r7",handles:["ev-001","ev-002"]};}};
 return {calls,request:{requiredSourceIds:["private-edition-a"],requestedSourceIds:["private-edition-a"],registry,evidenceIndex,grant:{readerId:"reader-a",workId:"mistborn-final-empire",editionId:"edition-es-a",maxReadingUnit:8,policyVersion:"policy-v1"},currentPolicyVersion:"policy-v1",store,expectedIndexRevision:"index-r7",...overrides}};
}
test("returns handles only after reader/work/edition-scoped authorization",async()=>{const {request,calls}=fixture();const r=await retrieveAuthorizedEvidenceHandles(request);assert.equal(r.allowed,true);assert.deepEqual(r.evidenceIds,["ev-001","ev-002"]);assert.deepEqual(calls[0],{readerId:"reader-a",workId:"mistborn-final-empire",sourceId:"private-edition-a",editionId:"edition-es-a",expectedRevision:"index-r7"});});
test("does not call persistence for quarantined sources",async()=>{const {request,calls}=fixture();request.registry.get("private-edition-a").admission_state="quarantined";const r=await retrieveAuthorizedEvidenceHandles(request);assert.equal(r.allowed,false);assert.equal(calls.length,0);});
test("rejects stale index revisions",async()=>{const {request}=fixture();request.store.readSourceHandles=async()=>({revision:"index-r6",handles:["ev-001"]});assert.deepEqual(await retrieveAuthorizedEvidenceHandles(request),{allowed:false,reason:"evidence_index_revision_mismatch"});});
test("fails closed on store errors",async()=>{const {request}=fixture();request.store.readSourceHandles=async()=>{throw Error("offline");};assert.deepEqual(await retrieveAuthorizedEvidenceHandles(request),{allowed:false,reason:"evidence_store_unavailable"});});
test("rejects duplicate handles",async()=>{const {request}=fixture();request.store.readSourceHandles=async()=>({revision:"index-r7",handles:["ev-001","ev-001"]});assert.deepEqual(await retrieveAuthorizedEvidenceHandles(request),{allowed:false,reason:"invalid_persisted_evidence_handles"});});
test("rejects unexpected grant properties before store access",async()=>{const {request,calls}=fixture();request.grant={...request.grant,isAdmin:true};const r=await retrieveAuthorizedEvidenceHandles(request);assert.equal(r.allowed,false);assert.equal(calls.length,0);});
test("rejects empty reader scope before store access",async()=>{const {request,calls}=fixture();request.grant.readerId="";const r=await retrieveAuthorizedEvidenceHandles(request);assert.equal(r.allowed,false);assert.equal(calls.length,0);});
