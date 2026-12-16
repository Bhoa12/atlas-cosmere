import test from "node:test";
import assert from "node:assert/strict";
import { runAtomicHoidAnswer } from "./atomic-answer-pipeline.mjs";
import { readEvidencePayload } from "./evidence-payload-boundary.mjs";

function fixture(overrides = {}) {
  const calls = [];
  const ports = {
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
      assert.equal(Object.getPrototypeOf(input.authorizedEvidence["ev-1"]), null);
      assert.equal(Object.isFrozen(input.authorizedEvidence["ev-1"]), true);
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
  return { ports, calls };
}

test("runs in order and publishes only after authorization and validation", async () => {
  const { ports, calls } = fixture();
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Explain a concept", ports });
  assert.equal(result.status, "published");
  assert.deepEqual(calls, ["progress", "retrieve", "generate", "validate", "publish"]);
});

test("does not call provider when evidence exceeds reader progress", async () => {
  const { ports, calls } = fixture({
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
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Question", ports });
  assert.equal(result.code, "EVIDENCE_NOT_AUTHORIZED");
  assert.equal(calls.includes("generate"), false);
});

test("does not publish when the progress revision changed", async () => {
  const { ports } = fixture({
    async publishIfProgressUnchanged() { return { published: false }; },
  });
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Question", ports });
  assert.equal(result.code, "PROGRESS_CHANGED_OR_PUBLICATION_REJECTED");
});

test("fails closed when the provider invents a claim", async () => {
  const { ports } = fixture({
    async generateDraft() {
      return { answer: "Unsupported.", claims: [{ id: "invented", evidenceIds: [] }] };
    },
    async validateDraft() { return { allowed: false }; },
  });
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Question", ports });
  assert.equal(result.code, "DRAFT_VALIDATION_FAILED");
});

test("fails closed if an authorized evidence payload is absent", async () => {
  const { ports } = fixture({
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
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Question", ports });
  assert.equal(result.code, "INVALID_EVIDENCE_PAYLOAD_BOUNDARY");
});

test("never exposes adapter exceptions or falls back to generation", async () => {
  const { ports, calls } = fixture({
    async getAuthenticatedProgress() { throw new Error("secret adapter detail"); },
  });
  const result = await runAtomicHoidAnswer({ principalId: "reader-1", question: "Question", ports });
  assert.deepEqual(result, { status: "abstained", code: "RUNTIME_FAILURE" });
  assert.equal(calls.includes("generate"), false);
});

test("rejects accessor-backed evidence payloads without invoking the getter", () => {
  let invoked = false;
  const payloadMap = {};
  Object.defineProperty(payloadMap, "ev-1", {
    enumerable: true,
    get() { invoked = true; return { opaqueHandle: "must-not-escape" }; },
  });
  const result = readEvidencePayload(payloadMap, "ev-1");
  assert.deepEqual(result, { ok: false });
  assert.equal(invoked, false);
});

test("copies only an own enumerable data payload", () => {
  const payloadMap = Object.assign(Object.create(null), { "ev-1": { opaqueHandle: "private-store:1" } });
  assert.deepEqual(readEvidencePayload(payloadMap, "ev-1"), {
    ok: true, value: Object.assign(Object.create(null), { opaqueHandle: "private-store:1" }),
  });
});

test("blocks a cross-work answer when one work has no authenticated progress", async () => {
  const { ports, calls } = fixture({
    async retrieveCandidates() {
      calls.push("retrieve");
      return {
        authorizationInput: {
          claims: [{ id: "cross-work", kind: "fact", evidenceIds: ["known", "unknown-work"] }],
          evidenceRecords: [
            { id: "known", sourceUnits: [{ workId: "mistborn", editionId: "ed-1", chapterOrdinal: 3 }] },
            { id: "unknown-work", sourceUnits: [{ workId: "stormlight", editionId: "ed-a", chapterOrdinal: 1 }] },
          ],
        },
        evidencePayloadById: {
          known: { opaqueHandle: "private-store:known" },
          "unknown-work": { opaqueHandle: "private-store:unknown" },
        },
      };
    },
  });
  const result = await runAtomicHoidAnswer({
    principalId: "reader-1",
    question: "Compare two works",
    ports,
  });
  assert.equal(result.status, "abstained");
  assert.equal(result.code, "EVIDENCE_NOT_AUTHORIZED");
  assert.equal(calls.includes("generate"), false);
  assert.equal(calls.includes("publish"), false);
});

test("rejects nested accessors inside an evidence payload without invoking them", () => {
  let invoked = false;
  const nested = {};
  Object.defineProperty(nested, "opaqueHandle", {
    enumerable: true,
    get() { invoked = true; return "private-store:unsafe"; },
  });
  const result = readEvidencePayload({ "ev-1": nested }, "ev-1");
  assert.deepEqual(result, { ok: false });
  assert.equal(invoked, false);
});

test("rejects payload objects with extra fields instead of forwarding arbitrary data", () => {
  const result = readEvidencePayload({
    "ev-1": { opaqueHandle: "private-store:1", rawText: "must-not-be-forwarded" },
  }, "ev-1");
  assert.deepEqual(result, { ok: false });
});

test("returns a detached frozen opaque-handle record", () => {
  const original = { opaqueHandle: "private-store:1" };
  const result = readEvidencePayload({ "ev-1": original }, "ev-1");
  assert.equal(result.ok, true);
  assert.notEqual(result.value, original);
  assert.equal(Object.getPrototypeOf(result.value), null);
  assert.equal(Object.isFrozen(result.value), true);
  assert.deepEqual({ ...result.value }, { opaqueHandle: "private-store:1" });
});
