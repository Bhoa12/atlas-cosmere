import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceBatch } from "./authorizeEvidenceBatch.mjs";

const progress = { workId: "work-a", editionId: "edition-1", manifestRevision: "rev-3", chapterOrdinal: 4 };
const evidence = chapterOrdinal => ({ ...progress, chapterOrdinal });

test("returns only identifiers for authorized candidates and reason-coded rejections", () => {
  const result = authorizeEvidenceBatch({ progress, candidates: [
    { evidenceId: "ev-1", evidence: evidence(2) },
    { evidenceId: "ev-2", evidence: evidence(5) }
  ] });
  assert.deepEqual(result, {
    valid: true,
    allowedEvidenceIds: ["ev-1"],
    rejected: [{ evidenceId: "ev-2", reason: "beyond_progress" }]
  });
});

test("empty batch is valid and produces no evidence", () => {
  assert.deepEqual(authorizeEvidenceBatch({ progress, candidates: [] }),
    { valid: true, allowedEvidenceIds: [], rejected: [] });
});

test("rejects duplicate IDs as an invalid batch rather than ambiguously authorizing", () => {
  const result = authorizeEvidenceBatch({ progress, candidates: [
    { evidenceId: "same", evidence: evidence(1) },
    { evidenceId: "same", evidence: evidence(2) }
  ] });
  assert.equal(result.valid, false);
  assert.deepEqual(result.allowedEvidenceIds, []);
});

test("bounds batch size and rejects malformed rows", () => {
  assert.equal(authorizeEvidenceBatch({ progress, candidates: Array(501).fill({ evidenceId: "x", evidence: evidence(1) }) }).valid, false);
  assert.equal(authorizeEvidenceBatch({ progress, candidates: [{ evidenceId: "", evidence: evidence(1) }] }).valid, false);
});

test("does not execute getters and fails closed on hostile proxies", () => {
  let invoked = false;
  const row = Object.defineProperty({}, "evidenceId", { get() { invoked = true; return "x"; } });
  assert.equal(authorizeEvidenceBatch({ progress, candidates: [row] }).valid, false);
  assert.equal(invoked, false);

  const proxy = new Proxy({}, { getPrototypeOf() { throw new Error("hostile"); } });
  assert.equal(authorizeEvidenceBatch({ progress, candidates: [proxy] }).valid, false);
});
