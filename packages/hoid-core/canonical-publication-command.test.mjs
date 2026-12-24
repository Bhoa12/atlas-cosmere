import test from "node:test";
import assert from "node:assert/strict";
import { buildCanonicalPublicationCommand } from "./canonical-publication-command.mjs";

const fence = () => ({
  readerId: "reader-a", bookId: "mistborn-era1", editionId: "edition-en",
  manifestDigest: "sha256:manifest", progressRevision: 7, chapterOrdinal: 12,
  authorizationRevision: 4, sourceCatalogRevision: 9,
  evidenceSetDigest: "sha256:authorized-evidence"
});
const grant = () => ({
  id: "grant-a", readerId: "reader-a", bookId: "mistborn-era1",
  editionId: "edition-en", evidenceSetDigest: "sha256:authorized-evidence"
});
const answer = () => ({ text: "Synthetic answer only.", digest: "sha256:answer" });

test("preserves every fence dimension in the durable publication command", () => {
  const command = buildCanonicalPublicationCommand({ fence: fence(), evidenceGrant: grant(), answer: answer() });
  assert.deepEqual(command.scope, { readerId: "reader-a", workId: "mistborn-era1", editionId: "edition-en" });
  assert.deepEqual(command.expected, {
    manifestDigest: "sha256:manifest", progressRevision: 7, chapterOrdinal: 12,
    authorizationRevision: 4, sourceCatalogRevision: 9,
    evidenceSetDigest: "sha256:authorized-evidence"
  });
  assert.equal(command.evidenceGrantId, "grant-a");
  assert.equal(command.answer.digest, "sha256:answer");
  assert.equal(Object.isFrozen(command), true);
  assert.equal(Object.isFrozen(command.expected), true);
});

test("rejects a grant from another reader, work, edition, or evidence set", () => {
  for (const [key, value] of [
    ["readerId", "reader-b"], ["bookId", "warbreaker"],
    ["editionId", "edition-fr"], ["evidenceSetDigest", "sha256:other"]
  ]) {
    const changed = { ...grant(), [key]: value };
    assert.throws(() => buildCanonicalPublicationCommand({
      fence: fence(), evidenceGrant: changed, answer: answer()
    }), /evidence_grant_context_mismatch/);
  }
});

test("rejects missing, invalid, negative, or unsafe revision values", () => {
  for (const key of ["progressRevision", "chapterOrdinal", "authorizationRevision", "sourceCatalogRevision"]) {
    const changed = { ...fence(), [key]: -1 };
    assert.throws(() => buildCanonicalPublicationCommand({
      fence: changed, evidenceGrant: grant(), answer: answer()
    }), /invalid_publication_context/);
  }
});

test("rejects accessor-backed security fields without invoking them", () => {
  let invoked = false;
  const hostile = fence();
  Object.defineProperty(hostile, "chapterOrdinal", {
    enumerable: true, get() { invoked = true; return 12; }
  });
  assert.throws(() => buildCanonicalPublicationCommand({
    fence: hostile, evidenceGrant: grant(), answer: answer()
  }), /invalid_publication_context/);
  assert.equal(invoked, false);
});

test("rejects extra authority-bearing fields", () => {
  const hostile = { ...fence(), trusted: true };
  assert.throws(() => buildCanonicalPublicationCommand({
    fence: hostile, evidenceGrant: grant(), answer: answer()
  }), /invalid_publication_context/);
});

test("rejects malformed candidate answer metadata", () => {
  assert.throws(() => buildCanonicalPublicationCommand({
    fence: fence(), evidenceGrant: grant(), answer: { text: "answer", digest: "" }
  }), /invalid_answer_candidate/);
});

test("does not allow a malformed evidence grant", () => {
  assert.throws(() => buildCanonicalPublicationCommand({
    fence: fence(), evidenceGrant: { ...grant(), id: "" }, answer: answer()
  }), /invalid_evidence_grant/);
});
