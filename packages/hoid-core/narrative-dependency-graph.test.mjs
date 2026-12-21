import test from "node:test";
import assert from "node:assert/strict";
import { createNarrativeDependencyIndex, evaluateNarrativeDisclosure } from "./narrative-dependency-graph.mjs";
const editions = [
  { workId: "mistborn-era1", editionId: "es-edition-a" },
  { workId: "stormlight-1", editionId: "es-edition-b" }
];
const edge = {
  edgeId: "cross-work-link-001", fromWorkId: "mistborn-era1", toWorkId: "stormlight-1",
  relation: "historical",
  gates: [
    { workId: "mistborn-era1", editionId: "es-edition-a", throughUnit: 24 },
    { workId: "stormlight-1", editionId: "es-edition-b", throughUnit: 3 }
  ],
  evidenceIds: ["evidence-001"], status: "verified"
};
const ready = new Map([
  ["mistborn-era1::es-edition-a", { completedThrough: 24, revision: 7 }],
  ["stormlight-1::es-edition-b", { completedThrough: 3, revision: 2 }]
]);
const revisions = new Map([
  ["mistborn-era1::es-edition-a", 7], ["stormlight-1::es-edition-b", 2]
]);
const index = () => createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge] });
const decide = (p = ready, r = revisions) => evaluateNarrativeDisclosure(index(), edge.edgeId, p, r);

test("allows a verified cross-work relation only after every gate", () => assert.equal(decide().allowed, true));
test("blocks if any related work is below its required unit", () => {
  const p = new Map(ready); p.set("stormlight-1::es-edition-b", { completedThrough: 2, revision: 2 });
  assert.equal(decide(p).reason, "reading_boundary_not_reached");
});
test("blocks missing progress rather than guessing", () => assert.equal(decide(new Map()).reason, "progress_unavailable"));
test("blocks unverified and quarantined edges", () => {
  const draft = { ...edge, status: "draft" };
  const draftIndex = createNarrativeDependencyIndex({ knownEditions: editions, edges: [draft] });
  assert.equal(evaluateNarrativeDisclosure(draftIndex, edge.edgeId, ready, revisions).reason, "edge_not_verified");
});
test("rejects unknown editions and duplicate edge identifiers", () => {
  assert.throws(() => createNarrativeDependencyIndex({
    knownEditions: editions,
    edges: [{ ...edge, gates: [{ ...edge.gates[0], editionId: "unknown" }, edge.gates[1]] }]
  }));
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [edge, edge] }));
});
test("rejects getters without invoking them", () => {
  let invoked = false; const hostile = { ...edge };
  Object.defineProperty(hostile, "status", { enumerable: true, configurable: true, get() { invoked = true; return "verified"; } });
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [hostile] }));
  assert.equal(invoked, false);
});
test("rejects symbol and hidden properties", () => {
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [{ ...edge, [Symbol("hidden")]: true }] }));
  const hidden = { ...edge }; Object.defineProperty(hidden, "secret", { value: true, enumerable: false });
  assert.throws(() => createNarrativeDependencyIndex({ knownEditions: editions, edges: [hidden] }));
});
test("blocks malformed progress and nonpositive revisions", () => {
  const p = new Map(ready); p.set("mistborn-era1::es-edition-a", { completedThrough: 999, revision: 0 });
  assert.equal(decide(p).reason, "progress_unavailable");
});
test("blocks stale progress even when its chapter threshold was previously met", () => {
  const r = new Map(revisions); r.set("mistborn-era1::es-edition-a", 8);
  assert.equal(decide(ready, r).reason, "stale_progress_revision");
});
test("requires explicit thresholds for both works", () => {
  assert.throws(() => createNarrativeDependencyIndex({
    knownEditions: editions,
    edges: [{ ...edge, gates: [edge.gates[0]] }]
  }));
});


test("does not trust an overridden Map#get when reading progress", () => {
  class ForgedMap extends Map {
    get() { return { completedThrough: 999, revision: 3 }; }
  }
  const forgedProgress = new ForgedMap();
  const forgedRevisions = new ForgedMap();
  const result = evaluateNarrativeDisclosure(index, "edge-1", forgedProgress, forgedRevisions);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "progress_unavailable");
});

test("rejects proxied Map snapshots without throwing", () => {
  const proxiedProgress = new Proxy(progressByEdition, {});
  const result = evaluateNarrativeDisclosure(index, "edge-1", proxiedProgress, currentRevisions);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "progress_unavailable");
});
