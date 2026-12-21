import test from "node:test";
import assert from "node:assert/strict";
import { createNarrativeDependencyIndex, evaluateNarrativeDisclosure } from "./narrative-dependency-graph.mjs";

const editions = [
  { workId: "mistborn-era1", editionId: "es-edition-a" },
  { workId: "stormlight-1", editionId: "es-edition-b" }
];
const edge = {
  edgeId: "cross-work-link-001",
  fromWorkId: "mistborn-era1",
  toWorkId: "stormlight-1",
  relation: "historical",
  gates: [
    { workId: "mistborn-era1", editionId: "es-edition-a", throughUnit: 24 },
    { workId: "stormlight-1", editionId: "es-edition-b", throughUnit: 3 }
  ],
  evidenceIds: ["evidence-001"],
  status: "verified"
};
const ready = new Map([
  ["mistborn-era1::es-edition-a", { completedThrough: 24, revision: 7 }],
  ["stormlight-1::es-edition-b", { completedThrough: 3, revision: 2 }]
]);

test("allows a verified cross-work relation only after every gate", () => {
  const index = createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge] });
  assert.equal(evaluateNarrativeDisclosure(index, edge.edgeId, ready).allowed, true);
});

test("blocks if any related work is below its required unit", () => {
  const index = createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge] });
  const progress = new Map(ready);
  progress.set("stormlight-1::es-edition-b", { completedThrough: 2, revision: 2 });
  assert.equal(evaluateNarrativeDisclosure(index, edge.edgeId, progress).reason, "reading_boundary_not_reached");
});

test("blocks missing progress rather than guessing", () => {
  const index = createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge] });
  assert.equal(evaluateNarrativeDisclosure(index, edge.edgeId, new Map()).reason, "progress_unavailable");
});

test("blocks unverified and quarantined edges", () => {
  const draft = { ...edge, status: "draft" };
  const index = createNarrativeDependencyIndex({ knownEditions: editions, edges: [draft] });
  assert.equal(evaluateNarrativeDisclosure(index, edge.edgeId, ready).reason, "edge_not_verified");
});

test("rejects unknown editions and duplicate edge identifiers", () => {
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [{ ...edge, gates: [{ ...edge.gates[0], editionId: "unknown" }, edge.gates[1] }] }));
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge, edge] }));
});

test("rejects getters without invoking them", () => {
  let invoked = false;
  const hostile = { ...edge };
  Object.defineProperty(hostile, "status", { enumerable: true, configurable: true, get() { invoked = true; return "verified"; } });
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [hostile] }));
  assert.equal(invoked, false);
});

test("rejects symbol and hidden properties", () => {
  const withSymbol = { ...edge, [Symbol("hidden")]: true };
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [withSymbol] }));
  const withHidden = { ...edge };
  Object.defineProperty(withHidden, "secret", { value: true, enumerable: false });
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [withHidden] }));
});

test("does not grant access for malformed progress objects", () => {
  const index = createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge] });
  const progress = new Map(ready);
  progress.set("mistborn-era1::es-edition-a", { completedThrough: 999, revision: 0 });
  assert.equal(evaluateNarrativeDisclosure(index, edge.edgeId, progress).reason, "progress_unavailable");
});
