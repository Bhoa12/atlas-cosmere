import test from "node:test";
import assert from "node:assert/strict";
import { createInvocationSnapshot } from "../../src/hoid/answer/createInvocationSnapshot.mjs";

const valid = () => ({
  request: { requestId: "req-1", query: "explain", options: { mode: "spoiler-safe" } },
  progress: { revision: "p-7", workId: "work-1", unitOrdinal: 4 }
});

test("detaches and recursively freezes request and progress", () => {
  const input = valid();
  const snapshot = createInvocationSnapshot(input);
  input.request.options.mode = "changed";
  input.progress.unitOrdinal = 99;
  assert.equal(snapshot.request.options.mode, "spoiler-safe");
  assert.equal(snapshot.progress.unitOrdinal, 4);
  assert.ok(Object.isFrozen(snapshot.request.options));
  assert.ok(Object.isFrozen(snapshot.progress));
});

test("requires stable request ID and progress revision", () => {
  const input = valid();
  input.request.requestId = " ";
  assert.throws(() => createInvocationSnapshot(input), /invalid_request_id/);
  const other = valid();
  other.progress.revision = "";
  assert.throws(() => createInvocationSnapshot(other), /invalid_progress_revision/);
});

test("rejects cycles and non-JSON values", () => {
  const input = valid();
  input.request.nested = input.request;
  assert.throws(() => createInvocationSnapshot(input), /cyclic_value/);
  const other = valid();
  other.request.value = undefined;
  assert.throws(() => createInvocationSnapshot(other), /unsupported_value/);
});

test("rejects accessors and exotic prototypes without invoking getters", () => {
  const input = valid();
  Object.defineProperty(input.request, "secret", { enumerable: true, get() { throw new Error("must not run"); } });
  assert.throws(() => createInvocationSnapshot(input), /accessor_property/);
  const other = valid();
  other.request.date = new Date();
  assert.throws(() => createInvocationSnapshot(other), /non_plain_object/);
});

test("rejects non-finite numbers and sparse arrays", () => {
  const input = valid();
  input.request.n = Number.NaN;
  assert.throws(() => createInvocationSnapshot(input), /non_finite_number/);
  const other = valid();
  other.request.list = Array(2);
  assert.throws(() => createInvocationSnapshot(other), /sparse_or_extended_array/);
});
