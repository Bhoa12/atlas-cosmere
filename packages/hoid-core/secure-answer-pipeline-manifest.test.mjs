import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(
  new URL("../../config/hoid/secure-answer-pipeline.v1.json", import.meta.url),
  "utf8"
));
const ids = manifest.stages.map(stage => stage.id);
const index = id => ids.indexOf(id);

test("manifest is versioned and fail-closed", () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.pipelineId, "hoid.secure-answer.v1");
  assert.equal(manifest.failClosed, true);
});

test("stage order is contiguous and unique", () => {
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(manifest.stages.map(stage => stage.order),
    Array.from({ length: ids.length }, (_, i) => i + 1));
  assert.ok(manifest.stages.every(stage => stage.required === true));
});

test("evidence integrity is checked before provider generation", () => {
  assert.ok(index("validate_evidence_integrity_pre_generation") <
    index("generate_untrusted_candidate"));
});

test("claim binding and semantic review happen after generation", () => {
  assert.ok(index("generate_untrusted_candidate") <
    index("parse_claims_and_bind_authorized_citations"));
  assert.ok(index("parse_claims_and_bind_authorized_citations") <
    index("review_semantic_support_post_generation"));
});

test("revalidation and atomic publication are the final stages", () => {
  assert.equal(ids.at(-2), "revalidate_before_release");
  assert.equal(ids.at(-1), "publish_atomically");
});

test("cache scope includes every HMAC v2 authorization dimension", () => {
  assert.deepEqual(manifest.cacheScope, [
    "schemaVersion", "pipelineVersion", "subjectId", "workId", "editionId",
    "progressRevision", "quarantineRegistryVersion", "sourceRegistryVersion",
    "authorizationPolicyVersion", "evidenceSnapshotVersion"
  ]);
});

test("provider authority is restricted and private text is excluded", () => {
  assert.equal(manifest.providerAuthority, "candidate-generation-only");
  assert.equal(manifest.copyrightPolicy.storeFullEpubText, false);
  assert.equal(manifest.copyrightPolicy.storeFullPassagesInAudit, false);
});
