import test from "node:test";
import assert from "node:assert/strict";
import { classifyPublicationReceipt } from "./classifyPublicationReceipt.mjs";

const attempt = {
  invocationId: "inv-1",
  idempotencyKey: "idem-1",
  answerDigest: "sha256:answer",
  progressRevision: "progress-7",
  authorizationRevision: "auth-3",
};

const receipt = (overrides = {}) => ({
  ...attempt,
  status: "committed",
  receiptId: "receipt-9",
  ...overrides,
});

test("accepts a committed receipt bound to the exact attempt", () => {
  assert.deepEqual(classifyPublicationReceipt(attempt, receipt()), {
    outcome: "committed",
    retryable: false,
    receiptId: "receipt-9",
  });
});

test("rejects a receipt bound to a different progress revision", () => {
  assert.deepEqual(
    classifyPublicationReceipt(attempt, receipt({ progressRevision: "progress-8" })),
    { outcome: "conflict", retryable: false, reason: "binding_mismatch" },
  );
});

test("reports unknown outcome as requiring reconciliation, never retryable", () => {
  assert.deepEqual(
    classifyPublicationReceipt(attempt, receipt({ status: "unknown", receiptId: undefined })),
    { outcome: "unknown", retryable: false, reason: "reconciliation_required" },
  );
});

test("allows retry only after authoritative not-committed receipt", () => {
  assert.deepEqual(
    classifyPublicationReceipt(attempt, receipt({
      status: "not_committed",
      receiptId: undefined,
      reason: "progress_changed",
    })),
    {
      outcome: "not_committed",
      retryable: true,
      reason: "progress_changed",
      idempotencyKey: "idem-1",
    },
  );
});

test("fails closed for malformed attempt or receipt", () => {
  assert.equal(classifyPublicationReceipt({}, receipt()).outcome, "invalid");
  assert.equal(classifyPublicationReceipt(attempt, receipt({ status: "maybe" })).outcome, "invalid");
});
