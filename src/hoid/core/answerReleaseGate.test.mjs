import test from "node:test";
import assert from "node:assert/strict";
import { authorizeAnswerRelease } from "./answerReleaseGate.mjs";

const progress = {
  workId: "work-a", editionId: "edition-a", boundaryMapVersion: "map-v1",
  progressRevision: "progress-v3", boundaryOrdinal: 12,
};
const evidenceRecords = [{
  evidenceId: "ev-1", workId: "work-a", editionId: "edition-a",
  boundaryMapVersion: "map-v1", sourceId: "source-a", locatorId: "loc-10",
  evidenceRevision: "ev-r1", startOrdinal: 9, endOrdinal: 12,
}];
const claims = [{ claimId: "claim-1", evidenceIds: ["ev-1"] }];
const assessments = [{
  claimId: "claim-1", evidenceIds: ["ev-1"], outcome: "supported",
  assessorId: "assessor-a", rubricVersion: "rubric-v1",
}];
const request = () => ({ progress, evidenceRecords, claims, assessments });

test("allows a complete in-scope, structurally linked and assessed answer", () => {
  assert.deepEqual(authorizeAnswerRelease(request()), {
    allowed: true, reason: "release_gates_passed",
  });
});

test("denies evidence beyond the reader boundary", () => {
  const input = request();
  input.evidenceRecords = [{ ...evidenceRecords[0], endOrdinal: 13 }];
  assert.equal(authorizeAnswerRelease(input).allowed, false);
});

test("denies missing claim evidence links", () => {
  const input = request();
  input.claims = [{ claimId: "claim-1", evidenceIds: [] }];
  assert.equal(authorizeAnswerRelease(input).reason, "claim_evidence_links_invalid");
});

test("denies unsupported assessments", () => {
  const input = request();
  input.assessments = [{ ...assessments[0], outcome: "insufficient" }];
  assert.equal(authorizeAnswerRelease(input).reason, "claim_support_denied");
});

test("denies empty and sparse evidence collections", () => {
  assert.equal(authorizeAnswerRelease({ ...request(), evidenceRecords: [] }).allowed, false);
  const sparse = [];
  sparse.length = 1;
  assert.equal(authorizeAnswerRelease({ ...request(), evidenceRecords: sparse }).allowed, false);
});

test("denies when no claims are present", () => {
  assert.equal(authorizeAnswerRelease({ ...request(), claims: [] }).allowed, false);
});
