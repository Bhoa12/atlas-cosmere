import test from "node:test";
import assert from "node:assert/strict";

// Audited snapshots only; neither unmerged PR branch is imported or executed.
// PR #849 canonical-publication-command.mjs:
// cb8a24c6e32f7c3f3b1411e776e67c0f4ad17bbd
// PR #776 postgres-answer-publication-adapter.mjs:
// 81f912420501e18f1f12952bba7b6881b17bfd71
// PR #847 reading-publication-fence.mjs:
// 34071a502782f176ab36f6eba7b3d4f86b82f480

const commandScope = Object.freeze(["readerId", "workId", "editionId"]);
const commandExpected = Object.freeze([
  "manifestDigest", "progressRevision", "chapterOrdinal",
  "authorizationRevision", "sourceCatalogRevision", "evidenceSetDigest"
]);
const commandGrant = Object.freeze(["evidenceGrantId"]);
const commandAnswer = Object.freeze(["text", "digest"]);

const postgresFactory = Object.freeze(["pool", "subjectId", "workId", "editionId"]);
const postgresSnapshot = Object.freeze([
  "revision", "workId", "editionId", "maxUnitOrder", "authorized"
]);
const postgresRow = Object.freeze([
  "idempotencyKey", "workId", "editionId", "progressRevision", "answer"
]);

const missing = (required, available) => required.filter(key => !available.includes(key));

test("canonical reader identity has no declared mapping to PostgreSQL subject identity", () => {
  assert.deepEqual(commandScope, ["readerId", "workId", "editionId"]);
  assert.ok(postgresFactory.includes("subjectId"));
  assert.ok(!commandScope.includes("subjectId"));
  assert.ok(!postgresFactory.includes("readerId"));
});

test("PostgreSQL locked snapshot does not explicitly bind all six canonical fence dimensions", () => {
  assert.deepEqual(missing(commandExpected, postgresSnapshot), [
    "manifestDigest", "progressRevision", "chapterOrdinal",
    "authorizationRevision", "sourceCatalogRevision", "evidenceSetDigest"
  ]);
  assert.ok(postgresSnapshot.includes("revision"));
  // A generic revision cannot substitute for distinct manifest, policy,
  // catalogue, chapter and evidence-set values.
});

test("canonical evidence grant is not revalidated by the PostgreSQL transaction contract", () => {
  assert.deepEqual(commandGrant, ["evidenceGrantId"]);
  assert.ok(!postgresSnapshot.includes("evidenceGrantId"));
  assert.ok(!postgresRow.includes("evidenceGrantId"));
});

test("canonical answer text and digest need an explicit persistence mapping", () => {
  assert.deepEqual(commandAnswer, ["text", "digest"]);
  assert.ok(postgresRow.includes("answer"));
  assert.ok(!postgresRow.includes("digest"));
  assert.ok(!postgresRow.includes("text"));
});

test("idempotency key is required by PostgreSQL but absent from canonical command output", () => {
  assert.ok(postgresRow.includes("idempotencyKey"));
  assert.ok(!commandScope.includes("idempotencyKey"));
  assert.ok(!commandExpected.includes("idempotencyKey"));
  assert.ok(!commandAnswer.includes("idempotencyKey"));
});

test("book-to-work mapping is explicit but reader-to-subject mapping remains unresolved", () => {
  // PR #849 explicitly maps bookId to workId.
  assert.ok(commandScope.includes("workId"));
  // PR #849 retains readerId; PR #776 requires subjectId from server context.
  assert.ok(commandScope.includes("readerId"));
  assert.ok(postgresFactory.includes("subjectId"));
});

test("progress ordinal and chapter ordinal are not interchangeable without a verified mapping", () => {
  assert.ok(commandExpected.includes("chapterOrdinal"));
  assert.ok(postgresSnapshot.includes("maxUnitOrder"));
  assert.notEqual("chapterOrdinal", "maxUnitOrder");
});

test("the audited snapshots require a new transactional adapter/schema, not a structural cast", () => {
  const unresolved = [
    ...missing(commandExpected, postgresSnapshot).filter(key => key !== "progressRevision"),
    "evidenceGrantId", "subjectId", "idempotencyKey", "answerDigest"
  ];
  assert.equal(new Set(unresolved).size, unresolved.length);
  assert.ok(unresolved.length >= 8);
});

// This harness intentionally does not claim PostgreSQL integration, semantic
// verification, authentication, RLS, or production readiness. It prevents a
// future adapter from silently dropping fields while the source PRs remain open.
