import test from "node:test";
import assert from "node:assert/strict";
import { evaluateReadingFrontier } from "./reading-frontier-policy.mjs";

const cursor = { workId: "mistborn-1", editionId: "es-1", manifestRevision: "toc-a", unitOrdinal: 8 };
const evidence = (evidenceId, workId, editionId, manifestRevision, unitOrdinal) =>
  ({ evidenceId, workId, editionId, manifestRevision, unitOrdinal });

test("allows evidence at or before the reader's exact edition frontier", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [evidence("e1", "mistborn-1", "es-1", "toc-a", 8)] });
  assert.equal(result.allowed, true);
  assert.equal(result.decisions[0].reason, "WITHIN_READER_FRONTIER");
});

test("rejects future units and mismatched editions or manifest revisions", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [
    evidence("future", "mistborn-1", "es-1", "toc-a", 9),
    evidence("edition", "mistborn-1", "es-2", "toc-a", 2),
    evidence("revision", "mistborn-1", "es-1", "toc-b", 2),
  ] });
  assert.equal(result.publishable, false);
  assert.deepEqual(result.decisions.map((item) => item.allowed), [false, false, false]);
});

test("never infers permission for another work from its ordinal", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [evidence("other", "stormlight-1", "es-1", "toc-a", 1)] });
  assert.equal(result.allowed, false);
  assert.equal(result.decisions[0].reason, "CROSS_WORK_GRANT_REQUIRED_OR_EXCEEDED");
});

test("allows another work only under an exact explicit grant", () => {
  const result = evaluateReadingFrontier({
    readerCursor: cursor,
    crossWorkGrants: [{ workId: "stormlight-1", editionId: "es-2", manifestRevision: "toc-r", maxUnitOrdinal: 3 }],
    evidence: [evidence("other", "stormlight-1", "es-2", "toc-r", 3)],
  });
  assert.equal(result.allowed, true);
  assert.equal(result.decisions[0].reason, "WITHIN_EXPLICIT_CROSS_WORK_GRANT");
});

test("denies the entire answer when any evidence item is unauthorized", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [
    evidence("safe", "mistborn-1", "es-1", "toc-a", 2),
    evidence("unsafe", "mistborn-1", "es-1", "toc-a", 10),
  ] });
  assert.equal(result.allowed, false);
  assert.equal(result.publishable, false);
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const hostile = { ...cursor };
  Object.defineProperty(hostile, "unitOrdinal", { enumerable: true, get() { invoked = true; return 1; } });
  assert.throws(() => evaluateReadingFrontier({ readerCursor: hostile, evidence: [evidence("e1", "mistborn-1", "es-1", "toc-a", 1)] }), /accessors/);
  assert.equal(invoked, false);
});

test("rejects duplicate or unknown schema fields", () => {
  const extra = { ...cursor, text: "must not enter the policy boundary" };
  assert.throws(() => evaluateReadingFrontier({ readerCursor: extra, evidence: [] }), /unsupported field/);
});

test("returns immutable decision records and fails closed on empty evidence", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [] });
  assert.equal(result.allowed, true);
  assert.equal(result.publishable, false);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.decisions), true);
});
