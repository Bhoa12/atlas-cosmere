import test from "node:test";
import assert from "node:assert/strict";
import { executeHoidAnswer } from "./answer-disclosure-orchestrator.mjs";

const work = Object.freeze({ workId: "mistborn-era1", editionId: "private-edition-1" });

function composeForSession(session, services, trace) {
  // The reader identity is derived from the server session, never from request JSON.
  const readerId = session.subjectId;
  return {
    readerId,
    question: "Explain the authorized topic.",
    readingContext: { ...work, throughUnit: services.progress.get(readerId) },
    authorization: {
      async authorizeReaderQuestion({ readerId: subject, readingContext }) {
        trace.push("authenticate-session");
        if (subject !== session.subjectId || !session.active) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        trace.push("resolve-catalogue");
        if (readingContext.workId !== work.workId ||
            readingContext.editionId !== work.editionId) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        trace.push("load-progress");
        const before = services.progress.get(subject);
        if (readingContext.throughUnit !== before) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        trace.push("authorize-spoiler-frontier");
        if (before < services.requiredUnit) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        trace.push("resolve-evidence");
        const evidenceIds = services.evidence[subject] ?? [];
        if (evidenceIds.length === 0) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        trace.push("revalidate-progress");
        if (services.progress.get(subject) !== before) {
          return { allowed: false, evidenceIds: [], publicationGuard: null };
        }
        return {
          allowed: true,
          evidenceIds,
          publicationGuard: Object.freeze({
            subjectId: subject,
            workId: work.workId,
            editionId: work.editionId,
            progressRevision: services.revision[subject]
          })
        };
      }
    },
    model: {
      async generate({ evidenceIds }) {
        trace.push("provider-generate");
        return {
          text: "A bounded explanation based on authorized evidence.",
          claims: [{ id: "claim-1", evidenceIds: [...evidenceIds] }]
        };
      }
    },
    verifier: {
      async verify({ draft }) {
        trace.push("semantic-verify");
        return {
          verified: true,
          claimCount: draft.claims.length,
          unsupportedClaimCount: 0
        };
      }
    },
    publisher: {
      async publishIfCurrent({ readerId: subject, publicationGuard }) {
        trace.push("transaction-compare-and-publish");
        if (subject !== publicationGuard.subjectId ||
            services.revision[subject] !== publicationGuard.progressRevision) {
          return { published: false, answerId: "", reason: "stale_progress_revision" };
        }
        return { published: true, answerId: `answer-${subject}`, reason: "committed" };
      }
    }
  };
}

function requestFor(session, services, trace) {
  const composed = composeForSession(session, services, trace);
  return executeHoidAnswer(composed);
}

test("vertical slice derives reader identity from session and commits only after verification", async () => {
  const trace = [];
  const services = {
    requiredUnit: 8,
    progress: new Map([["reader-a", 12], ["reader-b", 3]]),
    revision: { "reader-a": 4, "reader-b": 1 },
    evidence: { "reader-a": ["ev-a-1"], "reader-b": ["ev-b-1"] }
  };
  const result = await requestFor({ subjectId: "reader-a", active: true }, services, trace);
  assert.deepEqual(result, { status: "published", answerId: "answer-reader-a" });
  assert.deepEqual(trace, [
    "authenticate-session", "resolve-catalogue", "load-progress",
    "authorize-spoiler-frontier", "resolve-evidence", "revalidate-progress",
    "provider-generate", "semantic-verify", "transaction-compare-and-publish"
  ]);
});

test("reader B's insufficient progress cannot be replaced with reader A's progress", async () => {
  const trace = [];
  const services = {
    requiredUnit: 8,
    progress: new Map([["reader-a", 12], ["reader-b", 3]]),
    revision: { "reader-a": 4, "reader-b": 1 },
    evidence: { "reader-a": ["ev-a-1"], "reader-b": ["ev-b-1"] }
  };
  const result = await requestFor({ subjectId: "reader-b", active: true }, services, trace);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "disclosure_not_authorized");
  assert.equal(trace.includes("provider-generate"), false);
  assert.equal(trace.includes("transaction-compare-and-publish"), false);
});

test("progress revision changing before atomic publication prevents answer release", async () => {
  const trace = [];
  const services = {
    requiredUnit: 8,
    progress: new Map([["reader-a", 12]]),
    revision: { "reader-a": 4 },
    evidence: { "reader-a": ["ev-a-1"] }
  };
  const request = composeForSession(
    { subjectId: "reader-a", active: true }, services, trace
  );
  const originalPublisher = request.publisher.publishIfCurrent;
  request.publisher.publishIfCurrent = async input => {
    services.revision["reader-a"] = 5;
    return originalPublisher(input);
  };
  const result = await executeHoidAnswer(request);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "stale_progress_revision");
});
