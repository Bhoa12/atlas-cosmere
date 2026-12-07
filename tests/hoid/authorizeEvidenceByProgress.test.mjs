import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceByProgress } from "../../src/hoid/answer/authorizeEvidenceByProgress.mjs";

const progress = { workUnitCeilings: { mistborn1: 12, stormlight1: 4 } };

test("allows evidence at or before each explicitly authorized work ceiling", () => {
  const result = authorizeEvidenceByProgress(progress, [
    { evidenceId: "e1", workId: "mistborn1", unitOrdinal: 12 },
    { evidenceId: "e2", workId: "stormlight1", unitOrdinal: 2 },
  ]);
  assert.equal(result.valid, true);
  assert.equal(result.allowed.length, 2);
  assert.deepEqual(result.denied, []);
});

test("denies later units and works without an explicit ceiling", () => {
  const result = authorizeEvidenceByProgress(progress, [
    { evidenceId: "future", workId: "mistborn1", unitOrdinal: 13 },
    { evidenceId: "unknown", workId: "secret-work", unitOrdinal: 0 },
  ]);
  assert.deepEqual(result.allowed, []);
  assert.deepEqual(result.denied.map(x => x.reason), [
    "beyond-reading-ceiling", "work-not-authorized",
  ]);
});

test("fails closed on missing, fractional, negative, or unsafe ceilings", () => {
  for (const ceiling of [undefined, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const result = authorizeEvidenceByProgress({ workUnitCeilings: { w: ceiling } }, []);
    assert.equal(result.valid, false);
    assert.equal(result.error, "progress-gate:invalid-ceiling");
  }
});

test("denies malformed and sparse candidate entries", () => {
  const sparse = [];
  sparse.length = 2;
  sparse[1] = { evidenceId: "bad", workId: "mistborn1", unitOrdinal: "12" };
  const result = authorizeEvidenceByProgress(progress, sparse);
  assert.deepEqual(result.allowed, []);
  assert.deepEqual(result.denied.map(x => x.reason), [
    "sparse-candidate", "invalid-evidence-locator",
  ]);
});

test("does not mutate progress or candidate arrays", () => {
  const candidates = [{ evidenceId: "e", workId: "mistborn1", unitOrdinal: 1 }];
  const before = JSON.stringify({ progress, candidates });
  authorizeEvidenceByProgress(progress, candidates);
  assert.equal(JSON.stringify({ progress, candidates }), before);
});

test("contains hostile inspection failures and denies all evidence", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("synthetic"); } });
  const result = authorizeEvidenceByProgress(hostile, [
    { evidenceId: "e", workId: "mistborn1", unitOrdinal: 1 },
  ]);
  assert.equal(result.valid, false);
  assert.equal(result.error, "progress-gate:inspection-failed");
  assert.deepEqual(result.allowed, []);
});
