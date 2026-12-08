import test from "node:test";
import assert from "node:assert/strict";
import { createReaderProgressSnapshot } from "./readerProgressSnapshot.mjs";

const valid = () => ({
  workId: "work-a",
  editionId: "edition-a",
  boundaryMapVersion: "map-v1",
  progressRevision: "progress-7",
  boundaryOrdinal: 12,
});

test("creates detached frozen snapshot for explicit verified locator", () => {
  const input = valid();
  const snapshot = createReaderProgressSnapshot(input);
  assert.equal(snapshot.workId, "work-a");
  assert.equal(snapshot.boundaryOrdinal, 12);
  assert.equal(Object.isFrozen(snapshot), true);
  input.boundaryOrdinal = 99;
  assert.equal(snapshot.boundaryOrdinal, 12);
});

test("rejects missing edition/map/revision and invalid ordinals", () => {
  for (const [field, value] of [
    ["editionId", ""], ["boundaryMapVersion", ""],
    ["progressRevision", ""], ["boundaryOrdinal", -1],
    ["boundaryOrdinal", 1.5], ["boundaryOrdinal", Number.MAX_SAFE_INTEGER + 1],
  ]) {
    const input = valid();
    input[field] = value;
    assert.equal(createReaderProgressSnapshot(input), null);
  }
});

test("rejects accessor fields without invoking them", () => {
  const input = valid();
  let invoked = false;
  Object.defineProperty(input, "workId", {
    get() { invoked = true; return "work-a"; },
  });
  assert.equal(createReaderProgressSnapshot(input), null);
  assert.equal(invoked, false);
});

test("rejects exotic prototypes and hostile proxy inspection", () => {
  assert.equal(createReaderProgressSnapshot(Object.assign(Object.create({ inherited: true }), valid())), null);
  const hostile = new Proxy(valid(), { getOwnPropertyDescriptor() { throw new Error("no"); } });
  assert.equal(createReaderProgressSnapshot(hostile), null);
});

test("does not infer ordinal from chapter labels or accept absent boundaries", () => {
  const input = valid();
  delete input.boundaryOrdinal;
  input.chapter = "Chapter 12";
  assert.equal(createReaderProgressSnapshot(input), null);
});
