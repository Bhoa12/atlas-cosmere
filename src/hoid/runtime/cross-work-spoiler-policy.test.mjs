import test from "node:test";
import assert from "node:assert/strict";
import { createSpoilerPolicy, authorizeCrossWorkEvidence } from "./cross-work-spoiler-policy.mjs";

const policy = createSpoilerPolicy({
  works: [
    { workId: "mistborn-era1", editionIds: ["es-v1"] },
    { workId: "mistborn-era2", editionIds: ["es-v1"] },
    { workId: "stormlight-1", editionIds: ["es-v1"] }
  ],
  dependencies: [
    { fromWorkId: "mistborn-era2", toWorkId: "mistborn-era1", requiredThrough: 3 }
  ]
});
const snapshot = {
  activeWorkId: "mistborn-era2", activeEditionId: "es-v1", revision: 7,
  works: [
    { workId: "mistborn-era2", editionId: "es-v1", completedThrough: 4 },
    { workId: "mistborn-era1", editionId: "es-v1", completedThrough: 3 }
  ]
};
const evidence = (workId, chapter, editionId = "es-v1") =>
  ({ workId, editionId, chapter, evidenceId: "ev-1" });

test("allows evidence from the active work only through completed chapter", () => {
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era2", 4) }).allowed, true);
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era2", 5) }).reason, "chapter-not-completed");
});
test("allows a configured prerequisite only after its required progress", () => {
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era1", 2) }).allowed, true);
});
test("blocks unrelated works", () => {
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("stormlight-1", 1) }).reason, "cross-work-not-authorized");
});
test("blocks a prerequisite with missing progress", () => {
  const s = { ...snapshot, works: snapshot.works.slice(0, 1) };
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot: s, evidence: evidence("mistborn-era1", 1) }).reason, "prerequisite-progress-unavailable");
});
test("blocks when prerequisite completion is below dependency threshold", () => {
  const s = { ...snapshot, works: snapshot.works.map(x => x.workId === "mistborn-era1" ? { ...x, completedThrough: 2 } : x) };
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot: s, evidence: evidence("mistborn-era1", 1) }).reason, "prerequisite-not-completed");
});
test("blocks edition mismatch", () => {
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era1", 1, "other") }).allowed, false);
});
test("blocks malformed progress and evidence", () => {
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot: { ...snapshot, revision: -1 }, evidence: evidence("mistborn-era1", 1) }).allowed, false);
  assert.equal(authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era1", 0) }).allowed, false);
});
test("rejects duplicate work definitions and invalid graph edges", () => {
  assert.throws(() => createSpoilerPolicy({ works: [{ workId: "x", editionIds: [] }, { workId: "x", editionIds: [] }], dependencies: [] }));
  assert.throws(() => createSpoilerPolicy({ works: [{ workId: "x", editionIds: [] }], dependencies: [{ fromWorkId: "x", toWorkId: "missing", requiredThrough: 1 }] }));
});
test("does not mutate caller-owned policy or progress objects", () => {
  const before = JSON.stringify(snapshot);
  authorizeCrossWorkEvidence({ policy, snapshot, evidence: evidence("mistborn-era1", 1) });
  assert.equal(JSON.stringify(snapshot), before);
});
