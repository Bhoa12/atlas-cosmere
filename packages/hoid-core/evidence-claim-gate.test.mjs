import test from "node:test";
import assert from "node:assert/strict";
import { evaluateClaims } from "./evidence-claim-gate.mjs";

const base = {
  reader: { progressRevision: 4, progress: { mistborn1: { maxReadableChapterIndex: 12 } } },
  catalog: { revision: 2, books: { mistborn1: {} } },
  sourcePolicy: { revision: 7, sources: { private_epub: { status: "admitted", bookId: "mistborn1" } } },
};
const claim = (chapterIndex = 12) => ({ classification: "confirmed",
  evidence: [{ sourceId: "private_epub", bookId: "mistborn1", chapterIndex }] });

test("admits evidence at the reader progress boundary", () => {
  assert.equal(evaluateClaims({ ...base, claims: [claim()] }).allowed, true);
});
test("rejects evidence beyond reader progress", () => {
  const result = evaluateClaims({ ...base, claims: [claim(13)] });
  assert.equal(result.allowed, false);
  assert.equal(result.claimDecisions[0].code, "BEYOND_READER_PROGRESS");
});
test("rejects quarantined and unknown sources", () => {
  const sourcePolicy = { ...base.sourcePolicy, sources: { private_epub: { status: "quarantined" } } };
  assert.equal(evaluateClaims({ ...base, sourcePolicy, claims: [claim()] }).allowed, false);
});
test("rejects evidence bound to another book", () => {
  const sourcePolicy = { ...base.sourcePolicy, sources: { private_epub: { status: "admitted", bookId: "warbreaker" } } };
  assert.equal(evaluateClaims({ ...base, sourcePolicy, claims: [claim()] }).allowed, false);
});
test("allows an unknown classification without inventing evidence", () => {
  const result = evaluateClaims({ ...base, claims: [{ classification: "unknown" }] });
  assert.equal(result.allowed, true);
  assert.equal(result.claimDecisions[0].code, "UNKNOWN_WITHOUT_ASSERTION");
});
test("never echoes claim text or evidence payload", () => {
  const secret = "PRIVATE PASSAGE MUST NEVER BE RETURNED";
  const result = evaluateClaims({ ...base, claims: [{ ...claim(), text: secret }] });
  assert.equal(JSON.stringify(result).includes(secret), false);
});
