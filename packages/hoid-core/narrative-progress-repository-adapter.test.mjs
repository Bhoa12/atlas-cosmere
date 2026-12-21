import test from "node:test";
import assert from "node:assert/strict";
import { createNarrativeDependencyIndex } from "./narrative-dependency-graph.mjs";
import { evaluateNarrativeDisclosureForReader } from "./narrative-progress-repository-adapter.mjs";

const edge = {
  edgeId: "edge-1", fromWorkId: "work-a", toWorkId: "work-b", relation: "historical",
  status: "verified", evidenceIds: ["evidence-1"], gates: [
    { workId: "work-a", editionId: "ed-a", throughUnit: 4 },
    { workId: "work-b", editionId: "ed-b", throughUnit: 2 }
  ]
};
const index = createNarrativeDependencyIndex({
  knownEditions: [{ workId: "work-a", editionId: "ed-a" }, { workId: "work-b", editionId: "ed-b" }],
  edges: [edge]
});
const progressByEdition = new Map([
  ["work-a::ed-a", { completedThrough: 4, revision: 3 }],
  ["work-b::ed-b", { completedThrough: 2, revision: 9 }]
]);
const currentRevisions = new Map([["work-a::ed-a", 3], ["work-b::ed-b", 9]]);
const progressRepository = {
  async readCurrentForReader(request) {
    assert.equal(request.readerId, "reader-1");
    assert.equal(request.workEditions.length, 2);
    return { progressByEdition, currentRevisions };
  }
};
const evidenceRepository = {
  async readAuthorizedEvidenceForReader(request) {
    assert.equal(request.readerId, "reader-1");
    assert.deepEqual(request.evidenceIds, ["evidence-1"]);
    return { authorizedEvidenceIds: new Set(["evidence-1"]) };
  }
};
const evaluate = (progress = progressRepository, evidence = evidenceRepository) =>
  evaluateNarrativeDisclosureForReader(index, "edge-1", "reader-1", progress, evidence);

test("allows only after progress gates and every evidence ID are authorized", async () => {
  const result = await evaluate();
  assert.equal(result.allowed, true);
  assert.deepEqual(result.evidenceIds, ["evidence-1"]);
});
test("fails closed without either trusted repository capability", async () => {
  assert.equal((await evaluate(null, evidenceRepository)).allowed, false);
  assert.equal((await evaluate(progressRepository, null)).allowed, false);
});
test("fails closed when progress cannot be read consistently", async () => {
  const repository = { async readCurrentForReader() { throw new Error("storage unavailable"); } };
  assert.equal((await evaluate(repository, evidenceRepository)).reason, "authorization_dependency_unavailable");
});
test("fails closed for missing or malformed progress snapshots", async () => {
  const repository = { async readCurrentForReader() { return { progressByEdition: new Map() }; } };
  assert.equal((await evaluate(repository, evidenceRepository)).reason, "progress_unavailable");
});
test("does not accept caller-supplied progress maps", async () => {
  const forged = { progressByEdition, currentRevisions };
  assert.equal((await evaluate(forged, evidenceRepository)).allowed, false);
});
test("rejects a caller-forged verified index before querying repositories", async () => {
  let calls = 0;
  const forgedIndex = { edges: [edge] };
  const repository = {
    async readCurrentForReader() { calls++; return { progressByEdition, currentRevisions }; },
    async readAuthorizedEvidenceForReader() { calls++; return { authorizedEvidenceIds: new Set(["evidence-1"]) }; }
  };
  const result = await evaluateNarrativeDisclosureForReader(
    forgedIndex, "edge-1", "reader-1", repository, repository
  );
  assert.equal(result.allowed, false);
  assert.equal(calls, 0);
});
test("rejects an edge if any evidence is missing, quarantined, or unauthorized", async () => {
  const repository = { async readAuthorizedEvidenceForReader() { return { authorizedEvidenceIds: new Set() }; } };
  assert.equal((await evaluate(progressRepository, repository)).reason, "evidence_not_fully_authorized");
});
test("rechecks every progress revision after evidence resolution", async () => {
  let reads = 0;
  const changingProgress = { async readCurrentForReader() {
    reads++;
    if (reads === 1) return { progressByEdition, currentRevisions };
    const latest = new Map(currentRevisions);
    latest.set("work-b::ed-b", 10);
    return { progressByEdition, currentRevisions: latest };
  }};
  const result = await evaluate(changingProgress, evidenceRepository);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "stale_progress_revision");
  assert.equal(reads, 2);
});
test("rejects extra evidence IDs instead of silently accepting a mismatched set", async () => {
  const repository = { async readAuthorizedEvidenceForReader() {
    return { authorizedEvidenceIds: new Set(["evidence-1", "unexpected-evidence"]) };
  }};
  assert.equal((await evaluate(progressRepository, repository)).reason, "evidence_not_fully_authorized");
});
test("passes only reader, evidence IDs, and required work-edition keys to the evidence repository", async () => {
  let request;
  const repository = { async readAuthorizedEvidenceForReader(value) {
    request = value;
    return { authorizedEvidenceIds: new Set(["evidence-1"]) };
  }};
  await evaluate(progressRepository, repository);
  assert.deepEqual(Object.keys(request).sort(), ["evidenceIds", "readerId", "workEditions"]);
});
test("does not invoke overridden Map#get or Set#has while rechecking revisions and evidence", async () => {
  let overriddenCalls = 0;
  class HostileMap extends Map {
    get() { overriddenCalls++; throw new Error("overridden get must not run"); }
  }
  class HostileSet extends Set {
    has() { overriddenCalls++; throw new Error("overridden has must not run"); }
  }
  const safeProgress = () => new HostileMap([
    ["work-a::ed-a", { completedThrough: 4, revision: 3 }],
    ["work-b::ed-b", { completedThrough: 2, revision: 9 }]
  ]);
  const safeRevisions = () => new HostileMap([["work-a::ed-a", 3], ["work-b::ed-b", 9]]);
  const hostileProgressRepository = {
    async readCurrentForReader() {
      return { progressByEdition: safeProgress(), currentRevisions: safeRevisions() };
    }
  };
  const hostileEvidenceRepository = {
    async readAuthorizedEvidenceForReader() {
      return { authorizedEvidenceIds: new HostileSet(["evidence-1"]) };
    }
  };
  const result = await evaluate(hostileProgressRepository, hostileEvidenceRepository);
  assert.equal(result.allowed, true);
  assert.equal(overriddenCalls, 0);
});
test("fails closed when an incompatible Proxy wraps a native collection", async () => {
  const proxied = new Proxy(progressByEdition, { get() { throw new Error("no get trap expected"); } });
  const repository = { async readCurrentForReader() {
    return { progressByEdition: proxied, currentRevisions };
  }};
  const result = await evaluate(repository, evidenceRepository);
  assert.equal(result.allowed, false);
});

test("rejects inherited repository methods instead of treating prototypes as capabilities", async () => {
  const inherited = Object.create({
    async readCurrentForReader() { return { progressByEdition, currentRevisions }; }
  });
  const result = await evaluate(inherited, evidenceRepository);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "trusted_repositories_unavailable");
});

test("rejects getter-backed repository capabilities without invoking the getter", async () => {
  let getterCalls = 0;
  const hostile = Object.defineProperty({}, "readCurrentForReader", {
    enumerable: true,
    get() { getterCalls++; throw new Error("getter must not execute"); }
  });
  const result = await evaluate(hostile, evidenceRepository);
  assert.equal(result.allowed, false);
  assert.equal(getterCalls, 0);
});

test("rejects getter-backed snapshot fields without invoking their getters", async () => {
  let getterCalls = 0;
  const hostile = Object.defineProperty({ currentRevisions }, "progressByEdition", {
    enumerable: true,
    get() { getterCalls++; throw new Error("snapshot getter must not execute"); }
  });
  const repository = { async readCurrentForReader() { return hostile; } };
  const result = await evaluate(repository, evidenceRepository);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "progress_unavailable");
  assert.equal(getterCalls, 0);
});
