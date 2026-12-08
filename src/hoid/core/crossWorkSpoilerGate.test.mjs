import test from "node:test";
import assert from "node:assert/strict";
import { authorizeCrossWorkEvidence } from "./crossWorkSpoilerGate.mjs";

const mistborn = {
  workId: "mistborn-1",
  editionId: "edition-m1",
  boundaryMapVersion: "map-m1",
  progressRevision: "rev-4",
  boundaryOrdinal: 12,
};
const stormlight = {
  workId: "stormlight-1",
  editionId: "edition-s1",
  boundaryMapVersion: "map-s1",
  progressRevision: "rev-2",
  boundaryOrdinal: 5,
};
const evidence = {
  evidenceId: "ev-1",
  workId: "mistborn-1",
  editionId: "edition-m1",
  boundaryMapVersion: "map-m1",
  sourceId: "src-1",
  locatorId: "loc-8",
  startOrdinal: 8,
  endOrdinal: 12,
};

test("allows evidence within its own explicitly opted-in work boundary", () => {
  assert.deepEqual(
    authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [evidence]),
    { status: "allow", reason: "all_evidence_within_explicit_work_boundaries" },
  );
});

test("progress in one work does not authorize another work", () => {
  assert.equal(
    authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [{ ...evidence, workId: "stormlight-1" }]).status,
    "deny_spoiler",
  );
});

test("checks each work independently in a mixed-work batch", () => {
  const laterEvidence = { ...evidence, evidenceId: "ev-2", workId: "stormlight-1", editionId: "edition-s1", boundaryMapVersion: "map-s1", endOrdinal: 6 };
  assert.equal(
    authorizeCrossWorkEvidence({ "mistborn-1": mistborn, "stormlight-1": stormlight }, [evidence, laterEvidence]).reason,
    "beyond_work_boundary",
  );
});

test("rejects unknown edition or boundary map rather than inferring chronology", () => {
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [{ ...evidence, editionId: "unknown" }]).status, "deny_unverified");
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [{ ...evidence, boundaryMapVersion: "unknown" }]).status, "deny_unverified");
});

test("rejects a mixed batch if any evidence exceeds its own boundary", () => {
  assert.equal(
    authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [evidence, { ...evidence, evidenceId: "ev-2", endOrdinal: 13 }]).status,
    "deny_spoiler",
  );
});

test("rejects duplicate evidence IDs and malformed intervals", () => {
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [evidence, evidence]).status, "deny_unverified");
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [{ ...evidence, startOrdinal: 9, endOrdinal: 8 }]).status, "deny_unverified");
});

test("rejects accessor-backed fields without invoking them", () => {
  let invoked = false;
  const hostile = { ...evidence };
  Object.defineProperty(hostile, "endOrdinal", { get() { invoked = true; return 1; } });
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [hostile]).status, "deny_unverified");
  assert.equal(invoked, false);
});

test("does not accept inherited work authorization and abstains on sparse batches", () => {
  const inherited = Object.create({ "mistborn-1": mistborn });
  assert.equal(authorizeCrossWorkEvidence(inherited, [evidence]).status, "abstain");
  const sparse = [];
  sparse.length = 1;
  assert.equal(authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, sparse).status, "abstain");
});

test("denial decision does not echo blocked evidence or source text", () => {
  const blocked = { ...evidence, endOrdinal: 99, secret: "spoiler-bearing text" };
  const result = authorizeCrossWorkEvidence({ "mistborn-1": mistborn }, [blocked]);
  assert.equal(JSON.stringify(result).includes("secret"), false);
  assert.equal(JSON.stringify(result).includes("spoiler-bearing"), false);
});
