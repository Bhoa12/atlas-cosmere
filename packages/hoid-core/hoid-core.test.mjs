import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceSet, generateDraft, createInMemoryReleaseStore } from "./hoid-core.mjs";

const reader = Object.freeze({
  readerId: "reader-demo", progressRevision: "r7", workId: "work-demo", editionId: "edition-demo"
});
const evidence = [
  { evidenceId: "ev-1", workId: "work-demo", editionId: "edition-demo", sourceDigest: "sha256:fixture" },
  { evidenceId: "ev-2", workId: "work-demo", editionId: "edition-demo", sourceDigest: "sha256:fixture" }
];

test("receipt contains only explicitly allowed evidence", () => {
  const receipt = authorizeEvidenceSet({ reader, evidence, decisions: [true, false], sourceDigest: "sha256:fixture" });
  assert.deepEqual(receipt.evidenceIds, ["ev-1"]);
  assert.equal(Object.isFrozen(receipt), true);
});

test("unknown policy decision fails closed", () => {
  assert.throws(() => authorizeEvidenceSet({
    reader, evidence: [evidence[0]], decisions: ["allow"], sourceDigest: "sha256:fixture"
  }), { code: "INVALID_POLICY_DECISION" });
});

test("ungranted cross-work evidence is rejected", () => {
  const cross = { ...evidence[0], workId: "other-work" };
  assert.throws(() => authorizeEvidenceSet({
    reader, evidence: [cross], decisions: [true], sourceDigest: "sha256:fixture"
  }), { code: "UNGRANTED_CROSS_WORK_EVIDENCE" });
});

test("source digest mismatch is rejected", () => {
  assert.throws(() => authorizeEvidenceSet({
    reader, evidence: [{ ...evidence[0], sourceDigest: "sha256:wrong" }],
    decisions: [true], sourceDigest: "sha256:fixture"
  }), { code: "SOURCE_DIGEST_MISMATCH" });
});

test("provider receives only receipt-authorized evidence and no reader identity", async () => {
  const receipt = authorizeEvidenceSet({ reader, evidence, decisions: [true, false], sourceDigest: "sha256:fixture" });
  let input;
  await generateDraft({ provider: { generate: async value => { input = value; return "draft"; } },
    question: "Explain the concept", reader, evidence, receipt });
  assert.deepEqual(input.evidence.map(item => item.evidenceId), ["ev-1"]);
  assert.equal("readerId" in input.readerContext, false);
});

test("receipt cannot be replayed against a different progress revision", async () => {
  const receipt = authorizeEvidenceSet({ reader, evidence: [evidence[0]], decisions: [true], sourceDigest: "sha256:fixture" });
  await assert.rejects(generateDraft({
    provider: { generate: async () => "draft" }, question: "Q",
    reader: { ...reader, progressRevision: "r8" }, evidence: [evidence[0]], receipt
  }), { code: "RECEIPT_CONTEXT_MISMATCH" });
});

test("release persists when revision still matches", () => {
  const receipt = authorizeEvidenceSet({ reader, evidence: [evidence[0]], decisions: [true], sourceDigest: "sha256:fixture" });
  const store = createInMemoryReleaseStore({ "reader-demo": "r7" });
  store.release({ receipt, answer: "Original explanation", citations: ["ev-1"] });
  assert.equal(store.listAnswers().length, 1);
});

test("rewind/update before release prevents storage", () => {
  const receipt = authorizeEvidenceSet({ reader, evidence: [evidence[0]], decisions: [true], sourceDigest: "sha256:fixture" });
  const store = createInMemoryReleaseStore({ "reader-demo": "r7" });
  store.updateProgress("reader-demo", "r8");
  assert.throws(() => store.release({ receipt, answer: "Answer", citations: ["ev-1"] }), { code: "STALE_PROGRESS" });
  assert.equal(store.listAnswers().length, 0);
});

test("citations outside the exact receipt are rejected", () => {
  const receipt = authorizeEvidenceSet({ reader, evidence: [evidence[0]], decisions: [true], sourceDigest: "sha256:fixture" });
  const store = createInMemoryReleaseStore({ "reader-demo": "r7" });
  assert.throws(() => store.release({
    receipt, answer: "Answer", citations: ["ev-2"]
  }), { code: "CITATION_NOT_AUTHORIZED" });
  assert.equal(store.listAnswers().length, 0);
});
