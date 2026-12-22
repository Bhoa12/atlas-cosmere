import test from "node:test";
import assert from "node:assert/strict";
import { publishAnswerAtomically } from "./atomic-answer-publication.mjs";

const valid = () => ({
  readerId: "reader-a", workId: "mistborn-final-empire", editionId: "edition-en-1",
  progressRevision: 7, catalogRevision: 3, sourcePolicyRevision: 12,
  evidenceIndexRevision: 9, answer: "Synthetic answer; not book content.",
});

test("publishes only after the atomic publisher confirms commit", async () => {
  let received;
  const result = await publishAnswerAtomically(valid(), {
    async compareAndPublish(input) { received = input; return { committed: true }; },
  });
  assert.equal(result.published, true);
  assert.equal(received.expected.progressRevision, 7);
  assert.equal(received.readerId, "reader-a");
});

test("denies when progress changed during generation", async () => {
  const result = await publishAnswerAtomically(valid(), {
    async compareAndPublish() { return { committed: false }; },
  });
  assert.deepEqual(result, { published: false, reason: "stale_or_uncommitted" });
});

test("fails closed when the publisher throws", async () => {
  const result = await publishAnswerAtomically(valid(), {
    async compareAndPublish() { throw new Error("database unavailable"); },
  });
  assert.deepEqual(result, { published: false, reason: "publication_failed" });
});

test("rejects accessor-backed request fields without invoking them", async () => {
  let invoked = false;
  const request = valid();
  Object.defineProperty(request, "progressRevision", {
    enumerable: true, get() { invoked = true; return 7; },
  });
  let called = false;
  const result = await publishAnswerAtomically(request, {
    async compareAndPublish() { called = true; return { committed: true }; },
  });
  assert.equal(invoked, false);
  assert.equal(called, false);
  assert.deepEqual(result, { published: false, reason: "invalid_request" });
});

test("rejects missing revisions and malformed publisher ports", async () => {
  const request = valid();
  delete request.sourcePolicyRevision;
  assert.equal((await publishAnswerAtomically(request, {
    async compareAndPublish() { return { committed: true }; },
  })).published, false);
  assert.deepEqual(await publishAnswerAtomically(valid(), {}), {
    published: false, reason: "invalid_publisher",
  });
});

test("does not return candidate answer content", async () => {
  const secretCandidate = "CANDIDATE_PRIVATE_ANSWER";
  const result = await publishAnswerAtomically({ ...valid(), answer: secretCandidate }, {
    async compareAndPublish() { return { committed: false }; },
  });
  assert.equal(JSON.stringify(result).includes(secretCandidate), false);
});
