import test from "node:test";
import assert from "node:assert/strict";
import { validateReadingDependencyGraph, authorizeReadingEvidence } from "./reading-dependency-graph.mjs";

const node = (id, workId = id) => ({ id, workId, editionId: "edition-1", manifestRevision: "toc-1", unitId: "chapter-1" });
const graph = (dependencies = []) => ({ schemaVersion: 1, graphId: "cosmere-reading", revision: "r1", nodes: [node("a"), node("b"), node("c")], dependencies });
const grant = (n) => ({ workId: n.workId, editionId: n.editionId, manifestRevision: n.manifestRevision, unitId: n.unitId });

test("validates a versioned acyclic dependency graph", () => {
  const result = validateReadingDependencyGraph(graph([{ from: "a", to: "b" }]));
  assert.equal(result.revision, "r1");
});

test("rejects unknown dependency endpoints", () => {
  assert.throws(() => validateReadingDependencyGraph(graph([{ from: "a", to: "missing" }])), /unknown node/);
});

test("rejects duplicate nodes, scopes and edges", () => {
  assert.throws(() => validateReadingDependencyGraph({ ...graph(), nodes: [node("a"), node("a")] }), /duplicate node/);
  assert.throws(() => validateReadingDependencyGraph({ ...graph(), nodes: [node("a", "same"), node("b", "same")] }), /duplicate reading scope/);
  assert.throws(() => validateReadingDependencyGraph(graph([{ from: "a", to: "b" }, { from: "a", to: "b" }])), /duplicate dependency/);
});

test("rejects self edges and cycles", () => {
  assert.throws(() => validateReadingDependencyGraph(graph([{ from: "a", to: "a" }])), /self dependency/);
  assert.throws(() => validateReadingDependencyGraph(graph([{ from: "a", to: "b" }, { from: "b", to: "a" }])), /cycle/);
});

test("rejects sparse arrays", () => {
  const nodes = [node("a")]; nodes.length = 2;
  assert.throws(() => validateReadingDependencyGraph({ ...graph(), nodes }), /dense/);
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const bad = node("a");
  Object.defineProperty(bad, "workId", { enumerable: true, get() { invoked = true; return "x"; } });
  assert.throws(() => validateReadingDependencyGraph({ ...graph(), nodes: [bad] }), /data properties/);
  assert.equal(invoked, false);
});

test("requires explicit grants for transitive dependencies", () => {
  const g = validateReadingDependencyGraph(graph([{ from: "a", to: "b" }, { from: "b", to: "c" }]));
  const a = g.nodes.get("a");
  const b = g.nodes.get("b");
  const c = g.nodes.get("c");
  assert.equal(authorizeReadingEvidence(g, "a", [grant(a)]).allowed, false);
  assert.equal(authorizeReadingEvidence(g, "a", [grant(a), grant(b), grant(c)]).allowed, true);
});

test("fails closed for unknown evidence and duplicate grants", () => {
  const g = validateReadingDependencyGraph(graph());
  assert.equal(authorizeReadingEvidence(g, "missing", []).reason, "unknown_evidence_node");
  const a = grant(g.nodes.get("a"));
  assert.throws(() => authorizeReadingEvidence(g, "a", [a, a]), /duplicate reading grant/);
});

test("does not mutate caller-owned graph records", () => {
  const input = graph([{ from: "a", to: "b" }]);
  const before = JSON.stringify(input);
  validateReadingDependencyGraph(input);
  assert.equal(JSON.stringify(input), before);
});
