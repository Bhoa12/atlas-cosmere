import test from "node:test";
import assert from "node:assert/strict";
import { answerTransaction, HoidTransactionError } from "./answer-transaction.mjs";

function fixture(overrides = {}) {
  const calls = { providerEvidence: null, authorized: [] };
  const context = {
    readerId: "reader-1",
    progressRevision: "rev-4",
    workId: "work-1",
    editionId: "edition-es",
    position: { completedThrough: 12, currentChapter: 13 }
  };
  const deps = {
    loadReaderContext: async () => context,
    retrieveEvidence: async () => [
      { evidenceId: "e-safe", workId: "work-1", chapter: 10 },
      { evidenceId: "e-later", workId: "work-1", chapter: 14 }
    ],
    authorizeEvidence: async ({ evidence }) => evidence.evidenceId === "e-safe",
    provider: {
      generate: async ({ evidence }) => {
        calls.providerEvidence = evidence;
        return { text: "draft" };
      }
    },
    validateAnswer: async ({ authorizedEvidence }) => ({
      answer: "Explicación original respaldada.",
      citations: authorizedEvidence.map(item => item.evidenceId)
    }),
    getProgressRevision: async () => "rev-4",
    ...overrides
  };
  return { deps, calls };
}

test("sends only individually authorized evidence to the provider", async () => {
  const { deps, calls } = fixture();
  const result = await answerTransaction(deps, {
    sessionToken: "session", question: "Pregunta", progress: { completedThrough: 999 }
  });
  assert.deepEqual(calls.providerEvidence.map(x => x.evidenceId), ["e-safe"]);
  assert.equal(result.progressRevision, "rev-4");
  assert.equal(result.spoilerAuthorization, "passed");
});

test("rejects a request without an authenticated session", async () => {
  const { deps } = fixture();
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "", question: "Pregunta" }),
    error => error instanceof HoidTransactionError && error.code === "INVALID_REQUEST"
  );
});

test("fails closed when trusted reader context is incomplete", async () => {
  const { deps } = fixture({ loadReaderContext: async () => ({ readerId: "reader-1" }) });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "INVALID_READER_CONTEXT"
  );
});

test("fails closed when no evidence is authorized", async () => {
  const { deps } = fixture({ authorizeEvidence: async () => false });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "NO_AUTHORIZED_EVIDENCE"
  );
});

test("rejects malformed evidence before calling the provider", async () => {
  let called = false;
  const { deps } = fixture({
    retrieveEvidence: async () => [{ chapter: 3 }],
    provider: { generate: async () => { called = true; return "draft"; } }
  });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "INVALID_EVIDENCE"
  );
  assert.equal(called, false);
});

test("rejects non-boolean authorization decisions", async () => {
  const { deps } = fixture({ authorizeEvidence: async () => "allow" });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "INVALID_AUTHORIZATION_DECISION"
  );
});

test("discards a generated answer if progress changes before publication", async () => {
  const { deps } = fixture({ getProgressRevision: async () => "rev-5" });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "PROGRESS_CHANGED"
  );
});

test("rejects an answer without citations", async () => {
  const { deps } = fixture({ validateAnswer: async () => ({ answer: "Sin respaldo", citations: [] }) });
  await assert.rejects(
    answerTransaction(deps, { sessionToken: "session", question: "Pregunta" }),
    error => error.code === "ANSWER_VALIDATION_FAILED"
  );
});

test("returns an immutable publication envelope", async () => {
  const { deps } = fixture();
  const result = await answerTransaction(deps, { sessionToken: "session", question: "Pregunta" });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.citations), true);
});
