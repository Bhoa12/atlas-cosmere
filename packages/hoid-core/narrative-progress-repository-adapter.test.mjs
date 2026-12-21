import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNarrativeDisclosureForReader } from "./narrative-progress-repository-adapter.mjs";

const index = { edges: [{
  edgeId: "edge-1", status: "verified",
  gates: [
    { workId: "work-a", editionId: "ed-a", throughUnit: 4 },
    { workId: "work-b", editionId: "ed-b", throughUnit: 2 }
  ]
}] };
const progressByEdition = new Map([
  ["work-a::ed-a", { completedThrough: 4, revision: 3 }],
  ["work-b::ed-b", { completedThrough: 2, revision: 9 }]
]);
const currentRevisions = new Map([["work-a::ed-a", 3], ["work-b::ed-b", 9]]);

test("loads all reader progress through one trusted repository call", async () => {
  let calls = 0;
  const repository = { async readCurrentForReader(request) {
    calls++;
    assert.equal(request.readerId, "reader-1");
    assert.equal(request.workEditions.length, 2);
    return { progressByEdition, currentRevisions };
  }};
  const result = await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", repository);
  assert.equal(result.allowed, true);
  assert.equal(calls, 1);
});

test("fails closed without a repository capability", async () => {
  const result = await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", null);
  assert.equal(result.allowed, false);
});

test("fails closed when the repository cannot return a consistent snapshot", async () => {
  const repository = { async readCurrentForReader() { throw new Error("storage unavailable"); } };
  const result = await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", repository);
  assert.equal(result.reason, "progress_unavailable");
});

test("fails closed for missing or malformed repository snapshots", async () => {
  const repository = { async readCurrentForReader() { return { progressByEdition: new Map() }; } };
  const result = await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", repository);
  assert.equal(result.reason, "progress_unavailable");
});

test("does not accept caller-supplied progress maps", async () => {
  const result = await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", {
    progressByEdition, currentRevisions
  });
  assert.equal(result.allowed, false);
});

test("passes only the reader and required work-edition keys to the repository", async () => {
  let request;
  const repository = { async readCurrentForReader(value) {
    request = value;
    return { progressByEdition, currentRevisions };
  }};
  await evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-2", repository);
  assert.deepEqual(Object.keys(request).sort(), ["readerId", "workEditions"]);
});
