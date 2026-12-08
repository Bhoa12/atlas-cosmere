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

test("rejects accessor-backed top-level fields without invoking them", () => {
  let invoked = false;
  const input = request();
  Object.defineProperty(input, "progress", {
    enumerable: true,
    get() { invoked = true; return progress; },
  });
  assert.equal(authorizeAnswerRelease(input).allowed, false);
  assert.equal(invoked, false);
});

test("rejects inherited required fields", () => {
  const input = Object.assign(Object.create({ progress }), {
    evidenceRecords, claims, assessments,
  });
  assert.equal(authorizeAnswerRelease(input).allowed, false);
});

test("accepts a plain data-property request", () => {
  assert.deepEqual(authorizeAnswerRelease(request()), {
    allowed: true, reason: "release_gates_passed",
  });
});
