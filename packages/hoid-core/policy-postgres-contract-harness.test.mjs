import test from "node:test";
import assert from "node:assert/strict";

// These are reviewed snapshots, not imports from unmerged PR branches.
// PR #829: policy-pipeline.mjs at 8872e0938516a846e3aa615d1df78d1f9dc2bd27
// PR #776: postgres-answer-publication-adapter.mjs at 81f912420501e18f1f12952bba7b6881b17bfd71

const pipelinePublisherInput = Object.freeze([
  "candidate", "scope", "snapshot", "policyRevision", "claimSetRevision"
]);
const pipelinePublisherResult = Object.freeze(["committed", "publicationId"]);
const postgresFactoryInput = Object.freeze(["pool", "subjectId", "workId", "editionId"]);
const postgresPortMethods = Object.freeze(["run"]);
const postgresTransactionMethods = Object.freeze([
  "readAuthorizationSnapshot", "insertPublishedAnswer"
]);
const postgresAnswerRow = Object.freeze([
  "idempotencyKey", "workId", "editionId", "progressRevision", "answer"
]);

function missing(required, available) {
  return required.filter(key => !available.includes(key));
}

test("PR #829 publisher call is not the PR #776 transaction-port interface", () => {
  assert.deepEqual(missing(postgresFactoryInput, pipelinePublisherInput),
    ["pool", "subjectId", "workId", "editionId"]);
  assert.deepEqual(missing(pipelinePublisherInput, postgresPortMethods),
    ["candidate", "scope", "snapshot", "policyRevision", "claimSetRevision"]);
  assert.deepEqual(missing(["publish"], postgresPortMethods), ["publish"]);
});

test("PR #776 requires a transaction callback and two ordered transaction methods", () => {
  assert.deepEqual(postgresPortMethods, ["run"]);
  assert.deepEqual(postgresTransactionMethods,
    ["readAuthorizationSnapshot", "insertPublishedAnswer"]);
  assert.notDeepEqual(postgresTransactionMethods, ["publish"]);
});

test("the canonical pipeline scope must be explicitly bound to database identity", () => {
  const pipelineScope = ["readerId", "workId", "editionId"];
  const databaseFactoryScope = ["subjectId", "workId", "editionId"];
  assert.deepEqual(missing(databaseFactoryScope, pipelineScope), ["subjectId"]);
  assert.deepEqual(missing(pipelineScope, databaseFactoryScope), ["readerId"]);
  // No implicit readerId <-> subjectId alias is authorized by either contract.
});

test("the candidate must be converted into a complete idempotent answer row", () => {
  const candidateEnvelope = ["candidate", "scope", "snapshot", "policyRevision", "claimSetRevision"];
  assert.deepEqual(missing(postgresAnswerRow, candidateEnvelope),
    ["idempotencyKey", "workId", "editionId", "progressRevision", "answer"]);
  assert.ok(candidateEnvelope.includes("candidate"));
  assert.ok(!postgresAnswerRow.includes("candidate"));
});

test("pipeline publication acknowledgement and PostgreSQL transaction result need an explicit adapter", () => {
  assert.deepEqual(pipelinePublisherResult, ["committed", "publicationId"]);
  assert.deepEqual(postgresPortMethods, ["run"]);
  assert.deepEqual(missing(pipelinePublisherResult, postgresPortMethods),
    ["committed", "publicationId"]);
});

test("the pipeline snapshot/revisions are not proven to cover the full publication fence", () => {
  const pipelinePublicationFields = ["scope", "snapshot", "policyRevision", "claimSetRevision"];
  const fenceDimensions = [
    "manifestDigest", "chapterOrdinal", "progressRevision",
    "authorizationPolicyRevision", "sourceCatalogueRevision",
    "evidenceSetDigest"
  ];
  assert.deepEqual(missing(fenceDimensions, pipelinePublicationFields), [
    "manifestDigest", "chapterOrdinal", "progressRevision",
    "authorizationPolicyRevision", "sourceCatalogueRevision", "evidenceSetDigest"
  ]);
});

test("this harness intentionally proves incompatibility rather than pretending to adapt", () => {
  const adapterImplemented = false;
  const productionCompositionAvailable = false;
  assert.equal(adapterImplemented, false);
  assert.equal(productionCompositionAvailable, false);
});
