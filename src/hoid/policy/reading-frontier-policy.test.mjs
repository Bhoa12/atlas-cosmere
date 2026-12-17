import test from "node:test";
import assert from "node:assert/strict";
import { evaluateReadingFrontier } from "./reading-frontier-policy.mjs";

const cursor = { workId: "mistborn-1", editionId: "es-1", manifestRevision: "toc-a", unitOrdinal: 8 };
const evidence = (evidenceId, workId, editionId, manifestRevision, unitOrdinal) => ({ evidenceId, workId, editionId, manifestRevision, unitOrdinal });

test("allows evidence at or before the exact reader frontier", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [evidence("e1", "mistborn-1", "es-1", "toc-a", 8)] });
  assert.equal(result.publishable, true);
});
test("rejects future units and edition or manifest mismatches", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [
    evidence("future", "mistborn-1", "es-1", "toc-a", 9),
    evidence("edition", "mistborn-1", "es-2", "toc-a", 2),
    evidence("revision", "mistborn-1", "es-1", "toc-b", 2),
  ] });
  assert.equal(result.publishable, false);
});
test("requires explicit grants for other works", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [evidence("other", "stormlight-1", "es-2", "toc-r", 1)] });
  assert.equal(result.publishable, false);
});
test("allows another work only under an exact explicit grant", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor,
    crossWorkGrants: [{ workId: "stormlight-1", editionId: "es-2", manifestRevision: "toc-r", maxUnitOrdinal: 3 }],
    evidence: [evidence("other", "stormlight-1", "es-2", "toc-r", 3)] });
  assert.equal(result.publishable, true);
});
test("denies the entire answer when any evidence is unauthorized", () => {
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [
    evidence("safe", "mistborn-1", "es-1", "toc-a", 2), evidence("unsafe", "mistborn-1", "es-1", "toc-a", 10)] });
  assert.equal(result.publishable, false);
});
test("rejects accessors without invoking them", () => {
  let invoked = false; const hostile = { ...cursor };
  Object.defineProperty(hostile, "unitOrdinal", { enumerable: true, get() { invoked = true; return 1; } });
  assert.throws(() => evaluateReadingFrontier({ readerCursor: hostile, evidence: [evidence("e1", "mistborn-1", "es-1", "toc-a", 1)] }), /accessors/);
  assert.equal(invoked, false);
});
test("rejects sparse arrays rather than allowing every() to skip holes", () => {
  const sparse = new Array(1);
  assert.throws(() => evaluateReadingFrontier({ readerCursor: cursor, evidence: sparse }), /dense data/);
});
test("rejects duplicate or ambiguous grants", () => {
  const grant = { workId: "stormlight-1", editionId: "es-2", manifestRevision: "toc-r", maxUnitOrdinal: 3 };
  assert.throws(() => evaluateReadingFrontier({ readerCursor: cursor, crossWorkGrants: [grant, { ...grant, maxUnitOrdinal: 99 }], evidence: [evidence("e", "stormlight-1", "es-2", "toc-r", 5)] }), /duplicate or ambiguous/);
});
test("rejects duplicate evidence identifiers", () => {
  const item = evidence("same", "mistborn-1", "es-1", "toc-a", 1);
  assert.throws(() => evaluateReadingFrontier({ readerCursor: cursor, evidence: [item, { ...item }] }), /duplicate evidenceId/);
});
test("rejects extra envelope fields and returns immutable decisions", () => {
  assert.throws(() => evaluateReadingFrontier({ readerCursor: cursor, evidence: [], text: "no" }), /unsupported field/);
  const result = evaluateReadingFrontier({ readerCursor: cursor, evidence: [evidence("e", "mistborn-1", "es-1", "toc-a", 1)] });
  assert.equal(Object.isFrozen(result.decisions[0]), true);
});
