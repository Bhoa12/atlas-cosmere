import test from "node:test";
import assert from "node:assert/strict";
import {
  createReaderSnapshot,
  authorizeEvidence,
} from "../../deps/hoid-pr-757/src/hoid/runtime/reader-progress-guard.mjs";
import {
  CATALOG_REVISION,
  evaluateSourceAdmission,
} from "../../deps/hoid-pr-790/packages/hoid-core/source-admission-policy.mjs";
import {
  publishAnswerAtomically,
} from "../../deps/hoid-pr-817/packages/hoid-core/atomic-answer-publication.mjs";

const workId = "mistborn-final-empire";
const editionId = "synthetic-es-edition";
const readerId = "synthetic-reader-a";

function progress(overrides = {}) {
  return {
    readerId,
    revision: 7,
    workId,
    editionId,
    completedThrough: 12,
    positionChapter: 13,
    positionStatus: "in_progress",
    ...overrides,
  };
}

function admittedMetadata() {
  return {
    workId,
    scope: "single_work",
    provenanceStatus: "metadata_verified",
    catalogRevision: CATALOG_REVISION,
    containsNarrativePayload: false,
  };
}

function publicationRequest(overrides = {}) {
  return {
    readerId,
    workId,
    editionId,
    progressRevision: 7,
    catalogRevision: 1,
    sourcePolicyRevision: 1,
    evidenceIndexRevision: 1,
    answer: "Synthetic answer; no Cosmere text.",
    ...overrides,
  };
}

test("composes declared-catalog admission, authenticated progress, chapter evidence, and atomic publication", async () => {
  const admission = evaluateSourceAdmission(admittedMetadata());
  assert.equal(admission.admitted, true);
  assert.equal(admission.admissionBasis, "bibliographic_metadata_only");

  const snapshotResult = createReaderSnapshot(readerId, progress());
  assert.equal(snapshotResult.ok, true);

  const evidence = {
    evidenceId: "opaque-synthetic-evidence-12",
    workId,
    editionId,
    chapter: 12,
  };
  const authorization = authorizeEvidence(snapshotResult.snapshot, evidence);
  assert.deepEqual(authorization, {
    authorized: true,
    evidenceId: evidence.evidenceId,
  });

  let publisherCalled = false;
  const publication = await publishAnswerAtomically(publicationRequest(), {
    async compareAndPublish(input) {
      publisherCalled = true;
      assert.equal(input.readerId, readerId);
      assert.equal(input.workId, workId);
      assert.equal(input.editionId, editionId);
      assert.deepEqual(input.expected, {
        progressRevision: 7,
        catalogRevision: 1,
        sourcePolicyRevision: 1,
        evidenceIndexRevision: 1,
      });
      assert.equal(input.answer, "Synthetic answer; no Cosmere text.");
      return { committed: true };
    },
  });

  assert.equal(publisherCalled, true);
  assert.deepEqual(publication, { published: true });
  assert.equal(JSON.stringify(publication).includes("Synthetic answer"), false);
});

test("denies evidence beyond the explicitly completed chapter before publication", async () => {
  const snapshotResult = createReaderSnapshot(readerId, progress());
  assert.equal(snapshotResult.ok, true);

  const authorization = authorizeEvidence(snapshotResult.snapshot, {
    evidenceId: "opaque-synthetic-evidence-13",
    workId,
    editionId,
    chapter: 13,
  });
  assert.equal(authorization.authorized, false);
  assert.equal(authorization.reason, "SPOILER_BOUNDARY");
});

test("does not publish when the atomic publisher reports a stale revision", async () => {
  let committed = false;
  const publication = await publishAnswerAtomically(
    publicationRequest({ progressRevision: 8 }),
    {
      async compareAndPublish() {
        return { committed };
      },
    },
  );
  assert.deepEqual(publication, {
    published: false,
    reason: "stale_or_uncommitted",
  });
});

test("catalog admission rejects narrative payloads and unknown works", () => {
  assert.equal(
    evaluateSourceAdmission({
      ...admittedMetadata(),
      containsNarrativePayload: true,
    }).admitted,
    false,
  );
  assert.equal(
    evaluateSourceAdmission({
      ...admittedMetadata(),
      workId: "unlisted-work",
    }).admitted,
    false,
  );
});
