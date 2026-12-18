import test from "node:test";
import assert from "node:assert/strict";
import { runAtomicHoidAnswer } from "./atomic-answer-pipeline.mjs";

function fixture(overrides = {}) {
  const calls = [];
  const ports = {
    async authenticateSession() { calls.push("authenticate"); return { principalId: "reader-1" }; },
    async getAuthenticatedProgress() {
      calls.push("progress");
      return { revision: "rev-1", byWork: { mistborn: { editionId: "ed-1", throughChapter: 8 } } };
    },
    async retrieveCandidates() {
      calls.push("retrieve");
      return {
        authorizationInput: {
          claims: [{ id: "claim-1", kind: "fact", evidenceIds: ["ev-1"] }],
          evidenceRecords: [{ id: "ev-1", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 7 }] }],
        },
        evidencePayloadById: { "ev-1": { opaqueHandle: "private-store:1" } },
      };
    },
    async generateDraft(input) {
      calls.push("generate");
      assert.deepEqual(Object.keys(input.authorizedEvidence), ["ev-1"]);
      return { answer: "A synthetic supported answer.", claims: [{ id: "claim-1", evidenceIds: ["ev-1"] }] };
    },
    async validateDraft({ draft, authorizedReceipts }) {
      calls.push("validate");
      assert.equal(draft.claims[0].id, authorizedReceipts[0].claimId);
      return { allowed: true };
    },
    async publishIfProgressUnchanged(input) {
      calls.push("publish");
      assert.equal(input.expectedRevision, "rev-1");
      return { published: true, answerId: "answer-1" };
    },
    ...overrides,
  };
  return { ports, calls, request: { sessionHandle: "server-session-handle", question: "Explain a concept", ports } };
}

test("authenticates the session before reading progress or retrieving evidence", async () => {
  const { request, calls } = fixture();
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.status, "published");
  assert.deepEqual(calls, ["authenticate", "progress", "retrieve", "generate", "validate", "publish"]);
});

test("rejects an unauthenticated session before accessing reader data", async () => {
  const { request, calls } = fixture({ async authenticateSession() { calls.push("authenticate"); return null; } });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "UNAUTHENTICATED_SESSION");
  assert.deepEqual(calls, ["authenticate"]);
});

test("rejects a caller-supplied principalId before invoking any adapter", async () => {
  const { request, calls } = fixture();
  request.principalId = "attacker";
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "INVALID_REQUEST");
  assert.deepEqual(calls, []);
});

test("rejects accessor-backed request envelopes without invoking getters", async () => {
  const { request, calls } = fixture();
  let invoked = false;
  Object.defineProperty(request, "sessionHandle", { enumerable: true, get() { invoked = true; return "fake"; } });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "INVALID_REQUEST");
  assert.equal(invoked, false);
  assert.deepEqual(calls, []);
});

test("rejects accessor-backed port tables without invoking getters", async () => {
  const { request, calls } = fixture();
  Object.defineProperty(request.ports, "authenticateSession", { enumerable: true, get() { throw new Error("must not run"); } });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "MISSING_RUNTIME_PORT");
  assert.deepEqual(calls, []);
});

test("does not call provider when evidence exceeds reader progress", async () => {
  const { request, calls } = fixture({
    async retrieveCandidates() {
      calls.push("retrieve");
      return {
        authorizationInput: {
          claims: [{ id: "c", kind: "fact", evidenceIds: ["e"] }],
          evidenceRecords: [{ id: "e", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 9 }] }],
        },
        evidencePayloadById: { e: { opaqueHandle: "private" } },
      };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "EVIDENCE_NOT_AUTHORIZED");
  assert.equal(calls.includes("generate"), false);
});

test("does not publish when the progress revision changed", async () => {
  const { request } = fixture({ async publishIfProgressUnchanged() { return { published: false }; } });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "PROGRESS_CHANGED_OR_PUBLICATION_REJECTED");
});

test("fails closed when the provider invents a claim", async () => {
  const { request } = fixture({
    async generateDraft() { return { answer: "Unsupported.", claims: [{ id: "invented", evidenceIds: [] }] }; },
    async validateDraft() { return { allowed: false }; },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "DRAFT_CLAIM_BINDING_FAILED");
});

test("fails closed when an authorized evidence payload is absent", async () => {
  const { request } = fixture({
    async retrieveCandidates() {
      return {
        authorizationInput: {
          claims: [{ id: "c", kind: "fact", evidenceIds: ["e"] }],
          evidenceRecords: [{ id: "e", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 2 }] }],
        },
        evidencePayloadById: {},
      };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "AUTHORIZED_EVIDENCE_PAYLOAD_MISSING");
});

test("never exposes adapter exceptions or falls back to generation", async () => {
  const { request, calls } = fixture({ async authenticateSession() { throw new Error("secret adapter detail"); } });
  const result = await runAtomicHoidAnswer(request);
  assert.deepEqual(result, { status: "abstained", code: "RUNTIME_FAILURE" });
  assert.equal(calls.includes("generate"), false);
});


test("rejects accessor-backed authentication results before reading identity", async () => {
  const { request, calls } = fixture({
    async authenticateSession() {
      calls.push("authenticate");
      return Object.defineProperty({}, "principalId", {
        enumerable: true,
        get() { throw new Error("identity getter must not run"); },
      });
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "UNAUTHENTICATED_SESSION");
  assert.deepEqual(calls, ["authenticate"]);
});

test("rejects accessor-backed nested retrieval envelopes before authorization", async () => {
  const { request, calls } = fixture({
    async retrieveCandidates() {
      calls.push("retrieve");
      const authorizationInput = Object.defineProperty({}, "claims", {
        enumerable: true,
        get() { throw new Error("claims getter must not run"); },
      });
      return { authorizationInput, evidencePayloadById: {} };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "INVALID_RETRIEVAL_RESULT");
  assert.equal(calls.includes("generate"), false);
});

test("rejects accessor-backed semantic validation receipts", async () => {
  const { request } = fixture({
    async validateDraft() {
      return Object.defineProperty({}, "allowed", {
        enumerable: true,
        get() { throw new Error("semantic getter must not run"); },
      });
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "DRAFT_VALIDATION_FAILED");
});

test("rejects accessor-backed publication results", async () => {
  const { request } = fixture({
    async publishIfProgressUnchanged() {
      return Object.defineProperty({}, "published", {
        enumerable: true,
        get() { throw new Error("publication getter must not run"); },
      });
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "PROGRESS_CHANGED_OR_PUBLICATION_REJECTED");
});


test("rejects provider-invented claims even when semantic adapter returns allowed", async () => {
  const { request, calls } = fixture({
    async generateDraft() {
      return { answer: "Unsupported synthetic answer.", claims: [{ id: "provider-invented", evidenceIds: [] }] };
    },
    async validateDraft() { calls.push("validate"); return { allowed: true }; },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "DRAFT_CLAIM_BINDING_FAILED");
  assert.equal(calls.includes("validate"), false);
  assert.equal(calls.includes("publish"), false);
});

test("rejects a draft that omits an authorized evidence link", async () => {
  const { request, calls } = fixture({
    async generateDraft() {
      return { answer: "Synthetic answer.", claims: [{ id: "claim-1", evidenceIds: [] }] };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "DRAFT_CLAIM_BINDING_FAILED");
  assert.equal(calls.includes("validate"), false);
  assert.equal(calls.includes("publish"), false);
});

test("rejects sparse provider claim arrays before semantic validation", async () => {
  const { request, calls } = fixture({
    async generateDraft() { return { answer: "Synthetic answer.", claims: new Array(1) }; },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "DRAFT_CLAIM_BINDING_FAILED");
  assert.equal(calls.includes("validate"), false);
});


test("never exposes payloads whose IDs are absent from authorized receipts", async () => {
  let providerInput;
  const { request } = fixture({
    async retrieveCandidates() {
      return {
        authorizationInput: {
          claims: [{ id: "claim-1", kind: "fact", evidenceIds: ["ev-1"] }],
          evidenceRecords: [{
            id: "ev-1",
            sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 7 }],
          }],
        },
        evidencePayloadById: {
          "ev-1": { opaqueHandle: "private-store:authorized" },
          "ev-future": { opaqueHandle: "private-store:future-chapter" },
          "ev-unrelated": { opaqueHandle: "private-store:unrelated" },
        },
      };
    },
    async generateDraft(input) {
      providerInput = input;
      assert.deepEqual(Object.keys(input.authorizedEvidence), ["ev-1"]);
      assert.equal(Object.hasOwn(input.authorizedEvidence, "ev-future"), false);
      assert.equal(Object.hasOwn(input.authorizedEvidence, "ev-unrelated"), false);
      return { answer: "Synthetic answer based on authorized evidence.", claims: [{ id: "claim-1", evidenceIds: ["ev-1"] }] };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.status, "published");
  assert.deepEqual(Object.keys(providerInput.authorizedEvidence), ["ev-1"]);
});


test("rejects accessor-backed authorized payload handles before provider invocation", async () => {
  const { request, calls } = fixture({
    async retrieveCandidates() {
      return {
        authorizationInput: {
          claims: [{ id: "claim-1", kind: "fact", evidenceIds: ["ev-1"] }],
          evidenceRecords: [{ id: "ev-1", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 7 }] }],
        },
        evidencePayloadById: {
          "ev-1": Object.defineProperty({}, "opaqueHandle", {
            enumerable: true,
            get() { throw new Error("payload getter must not run"); },
          }),
        },
      };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.code, "INVALID_AUTHORIZED_EVIDENCE_HANDLE");
  assert.equal(calls.includes("generate"), false);
});

test("copies authorized opaque handles into frozen provider input", async () => {
  let handle = "private-store:before";
  const { request } = fixture({
    async retrieveCandidates() {
      return {
        authorizationInput: {
          claims: [{ id: "claim-1", kind: "fact", evidenceIds: ["ev-1"] }],
          evidenceRecords: [{ id: "ev-1", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 7 }] }],
        },
        evidencePayloadById: { "ev-1": { opaqueHandle: handle } },
      };
    },
    async generateDraft(input) {
      handle = "private-store:after";
      assert.equal(Object.isFrozen(input.authorizedEvidence), true);
      assert.equal(Object.isFrozen(input.authorizedEvidence["ev-1"]), true);
      assert.equal(input.authorizedEvidence["ev-1"].opaqueHandle, "private-store:before");
      return { answer: "Synthetic answer.", claims: [{ id: "claim-1", evidenceIds: ["ev-1"] }] };
    },
  });
  const result = await runAtomicHoidAnswer(request);
  assert.equal(result.status, "published");
});
