import test from "node:test";
import assert from "node:assert/strict";
import { executeHoidAnswer } from "./answer-disclosure-orchestrator.mjs";

const PLAN = Object.freeze([
  Object.freeze({ workId: "mistborn-final-empire", editionId: "edition-mistborn-en", throughUnit: 8 }),
  Object.freeze({ workId: "stormlight-1", editionId: "edition-stormlight-en", throughUnit: 4 })
]);

function composeCrossWorkRequest({ progress, revisions, session, mutateBeforePublish } = {}) {
  const trace = [];
  const evidenceByWork = Object.freeze({
    "mistborn-final-empire": Object.freeze(["ev-mistborn-1"]),
    "stormlight-1": Object.freeze(["ev-stormlight-1"])
  });
  const primary = PLAN[0];
  const initialPrimaryProgress = progress.get(primary.workId);
  const publisher = {
    async publishIfCurrent({ readerId, publicationGuard }) {
      trace.push("publish");
      if (mutateBeforePublish) mutateBeforePublish();
      if (readerId !== session.subjectId) {
        return { published: false, answerId: "", reason: "subject_mismatch" };
      }
      for (const work of PLAN) {
        if (revisions.get(work.workId) !== publicationGuard.revisions[work.workId]) {
          return { published: false, answerId: "", reason: "stale_progress_revision" };
        }
      }
      return { published: true, answerId: "cross-work-answer-1", reason: "committed" };
    }
  };

  const request = {
    readerId: session.subjectId,
    question: "Compare the two authorized works at my current reading progress.",
    readingContext: {
      workId: primary.workId,
      editionId: primary.editionId,
      throughUnit: initialPrimaryProgress
    },
    authorization: {
      async authorizeReaderQuestion({ readerId, readingContext }) {
        trace.push("authorize");
        if (!session.active || readerId !== session.subjectId ||
            readingContext.workId !== primary.workId ||
            readingContext.editionId !== primary.editionId ||
            readingContext.throughUnit !== progress.get(primary.workId)) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        // The cross-work plan is server-owned. Client/model input cannot add
        // works, lower thresholds, or choose editions.
        for (const work of PLAN) {
          const current = progress.get(work.workId);
          if (!Number.isSafeInteger(current) || current < work.throughUnit) {
            return { allowed: false, evidenceIds: [], publicationGuard: null };
          }
        }
        const evidenceIds = PLAN.flatMap(work => [...evidenceByWork[work.workId]]);
        const guardedRevisions = Object.create(null);
        for (const work of PLAN) guardedRevisions[work.workId] = revisions.get(work.workId);
        return {
          allowed: true,
          evidenceIds,
          publicationGuard: Object.freeze({
            subjectId: readerId,
            revisions: Object.freeze(guardedRevisions)
          })
        };
      }
    },
    model: {
      async generate({ evidenceIds }) {
        trace.push("generate");
        return {
          text: "A comparison limited to the authorized evidence.",
          claims: [{ id: "claim-cross-work-1", evidenceIds: [...evidenceIds] }]
        };
      }
    },
    verifier: {
      async verify({ draft }) {
        trace.push("verify");
        return {
          verified: true,
          claimCount: draft.claims.length,
          unsupportedClaimCount: 0
        };
      }
    },
    publisher
  };
  return { request, trace };
}

function fixture({ secondWorkProgress = 4, mutateBeforePublish } = {}) {
  return composeCrossWorkRequest({
    session: { subjectId: "reader-a", active: true },
    progress: new Map([
      ["mistborn-final-empire", 10],
      ["stormlight-1", secondWorkProgress]
    ]),
    revisions: new Map([
      ["mistborn-final-empire", "mfe-r3"],
      ["stormlight-1", "sa-r7"]
    ]),
    mutateBeforePublish
  });
}

test("cross-work question is denied before provider generation when any required work is below its frontier", async () => {
  const { request, trace } = fixture({ secondWorkProgress: 3 });
  const result = await executeHoidAnswer(request);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "disclosure_not_authorized");
  assert.deepEqual(trace, ["authorize"]);
});

test("cross-work question is published only when both exact work frontiers are satisfied", async () => {
  const { request, trace } = fixture({ secondWorkProgress: 4 });
  const result = await executeHoidAnswer(request);
  assert.deepEqual(result, { status: "published", answerId: "cross-work-answer-1" });
  assert.deepEqual(trace, ["authorize", "generate", "verify", "publish"]);
});

test("a revision change in the secondary work blocks publication after generation", async () => {
  let revisions;
  const { request, trace } = fixture({
    secondWorkProgress: 4,
    mutateBeforePublish: () => revisions?.set("stormlight-1", "sa-r8")
  });
  revisions = new Map([
    ["mistborn-final-empire", "mfe-r3"],
    ["stormlight-1", "sa-r7"]
  ]);
  // Replace the fixture's publisher mutation target through its trusted closure.
  // The mutation callback is invoked at the final publication boundary.
  const result = await executeHoidAnswer(request);
  assert.deepEqual(result, {
    status: "denied",
    reason: "stale_progress_revision"
  });
  assert.deepEqual(trace, ["authorize", "generate", "verify", "publish"]);
});
