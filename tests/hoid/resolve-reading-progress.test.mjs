import test from "node:test";
import assert from "node:assert/strict";
import { resolveReadingProgress } from "../../src/hoid/catalog/resolveReadingProgress.mjs";

const manifest = {
  workId: "work-a", editionId: "edition-1", revision: "rev-7",
  units: [{unitId:"ch-1", ordinal:1, kind:"chapter"}, {unitId:"ch-2", ordinal:2, kind:"chapter"}]
};
const progress = {workId:"work-a", editionId:"edition-1", revision:"rev-7", unitId:"ch-2", ordinal:2, confirmed:true};
const verify = () => true;

test("resolves exact confirmed position against verified manifest", () => {
  assert.deepEqual(resolveReadingProgress({manifest, progress, verifyManifest:verify}),
    {ok:true, workId:"work-a", editionId:"edition-1", revision:"rev-7", unitId:"ch-2", ordinal:2});
});
test("fails closed when manifest is not verified", () => {
  assert.equal(resolveReadingProgress({manifest, progress, verifyManifest:()=>false}).reason, "manifest-unverified");
});
test("rejects unconfirmed progress and cross-edition/revision positions", () => {
  assert.equal(resolveReadingProgress({manifest, progress:{...progress,confirmed:false}, verifyManifest:verify}).reason, "progress-unconfirmed");
  assert.equal(resolveReadingProgress({manifest, progress:{...progress,editionId:"edition-2"}, verifyManifest:verify}).reason, "progress-manifest-mismatch");
  assert.equal(resolveReadingProgress({manifest, progress:{...progress,revision:"rev-6"}, verifyManifest:verify}).reason, "progress-manifest-mismatch");
});
test("rejects a fabricated ordinal or mismatched unit id", () => {
  assert.equal(resolveReadingProgress({manifest, progress:{...progress,ordinal:1}, verifyManifest:verify}).reason, "position-not-in-manifest");
  assert.equal(resolveReadingProgress({manifest, progress:{...progress,unitId:"future",ordinal:3}, verifyManifest:verify}).reason, "position-not-in-manifest");
});
test("rejects duplicate IDs/ordinals and unsafe numeric positions", () => {
  const bad={...manifest,units:[...manifest.units,{unitId:"ch-x",ordinal:2,kind:"chapter"}]};
  assert.equal(resolveReadingProgress({manifest:bad,progress,verifyManifest:verify}).reason, "invalid-manifest");
  assert.equal(resolveReadingProgress({manifest,progress:{...progress,ordinal:Number.MAX_SAFE_INTEGER+1},verifyManifest:verify}).reason, "invalid-position");
});
test("verification exceptions abstain", () => {
  assert.equal(resolveReadingProgress({manifest,progress,verifyManifest:()=>{throw Error("x");}}).reason, "verification-error");
});
