import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAnswerCandidate } from "./evaluateAnswerCandidate.ts";

const base = {
  text: "Respuesta respaldada.",
  claims: [{ id: "c1", evidenceIds: ["e1"], verified: true }],
  evidence: [{
    id: "e1", workId: "mistborn-1", sectionOrdinal: 4,
    provenanceVerified: true,
  }],
  progress: [{
    workId: "mistborn-1", editionId: "ed1",
    manifestRevision: "m1", completedThrough: 4,
  }],
  expectedProgressRevision: "p1",
  currentProgressRevision: "p1",
};

test("allows verified evidence at the completed boundary", () => {
  assert.deepEqual(evaluateAnswerCandidate(base), {
    allowed: true, evidenceIds: ["e1"],
  });
});

test("blocks evidence beyond the reader's progress", () => {
  const candidate = {
    ...base,
    evidence: [{ ...base.evidence[0], sectionOrdinal: 5 }],
  };
  assert.deepEqual(evaluateAnswerCandidate(candidate), {
    allowed: false, reason: "spoiler-boundary",
  });
});

test("blocks stale progress snapshots", () => {
  assert.deepEqual(evaluateAnswerCandidate({
    ...base, currentProgressRevision: "p2",
  }), { allowed: false, reason: "stale-progress" });
});

test("blocks claims without verified evidence", () => {
  assert.deepEqual(evaluateAnswerCandidate({
    ...base, claims: [{ id: "c1", evidenceIds: ["missing"], verified: true }],
  }), { allowed: false, reason: "missing-evidence" });
});

test("blocks unverified claims", () => {
  assert.deepEqual(evaluateAnswerCandidate({
    ...base, claims: [{ id: "c1", evidenceIds: ["e1"], verified: false }],
  }), { allowed: false, reason: "unverified-claim" });
});
