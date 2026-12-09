import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceAcrossWorks } from "./authorizeEvidenceAcrossWorks.mjs";
const progress = {
  "mistborn-1": { workId: "mistborn-1", editionId: "en", manifestRevision: "m1", chapterOrdinal: 7 },
  "stormlight-1": { workId: "stormlight-1", editionId: "en", manifestRevision: "r1", chapterOrdinal: 3 }
};
const evidence = (workId, chapterOrdinal, evidenceId) => ({
  evidenceId, evidence: { workId, editionId: "en", manifestRevision: workId === "mistborn-1" ? "m1" : "r1", chapterOrdinal }
});
test("uses independent progress ceilings for each work", () => {
  const result = authorizeEvidenceAcrossWorks({ progressByWork: progress, candidates: [evidence("mistborn-1",6,"a"),evidence("stormlight-1",4,"b"),evidence("stormlight-1",2,"c")] });
  assert.equal(result.valid,true); assert.deepEqual(result.allowedEvidenceIds,["a","c"]); assert.deepEqual(result.rejected,[{evidenceId:"b",reason:"beyond_progress"}]);
});
test("denies evidence when that work has no progress record", () => {
  const result = authorizeEvidenceAcrossWorks({progressByWork:{"mistborn-1":progress["mistborn-1"]},candidates:[evidence("stormlight-1",1,"x")]});
  assert.equal(result.valid,true); assert.deepEqual(result.rejected,[{evidenceId:"x",reason:"missing_work_progress"}]);
});
test("fails closed for malformed batches and duplicate evidence IDs", () => {
  const result=authorizeEvidenceAcrossWorks({progressByWork:progress,candidates:[evidence("mistborn-1",1,"same"),evidence("mistborn-1",2,"same")]});
  assert.equal(result.valid,false); assert.deepEqual(result.allowedEvidenceIds,[]);
});
test("rejects accessor-backed progress map without invoking its getter", () => {
  let invoked=false; const map={}; Object.defineProperty(map,"mistborn-1",{get(){invoked=true;return progress["mistborn-1"];}});
  const result=authorizeEvidenceAcrossWorks({progressByWork:map,candidates:[evidence("mistborn-1",1,"x")]});
  assert.equal(result.valid,true); assert.equal(invoked,false); assert.deepEqual(result.rejected,[{evidenceId:"x",reason:"missing_work_progress"}]);
});
test("rejects accessor-backed candidate indices without invoking getters", () => {
  let invoked=false; const candidates=[]; Object.defineProperty(candidates,"0",{configurable:true,get(){invoked=true;return evidence("mistborn-1",1,"x");}}); candidates.length=1;
  const result=authorizeEvidenceAcrossWorks({progressByWork:progress,candidates}); assert.equal(result.valid,false); assert.equal(invoked,false);
});
test("rejects custom iterator properties without invoking them", () => {
  const candidates=[evidence("mistborn-1",1,"x")]; Object.defineProperty(candidates,Symbol.iterator,{configurable:true,get(){throw new Error("must not execute");}});
  const result=authorizeEvidenceAcrossWorks({progressByWork:progress,candidates}); assert.equal(result.valid,false);
});
test("rejects sparse candidate arrays atomically", () => {
  const result=authorizeEvidenceAcrossWorks({progressByWork:progress,candidates:new Array(1)}); assert.equal(result.valid,false); assert.deepEqual(result.allowedEvidenceIds,[]);
});
test("rejects Array subclasses to enforce the plain-array contract", () => {
  class CandidateList extends Array {} const candidates=new CandidateList(evidence("mistborn-1",1,"x"));
  const result=authorizeEvidenceAcrossWorks({progressByWork:progress,candidates}); assert.equal(result.valid,false); assert.deepEqual(result.allowedEvidenceIds,[]);
});
