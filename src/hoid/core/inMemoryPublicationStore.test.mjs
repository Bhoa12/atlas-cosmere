import test from "node:test";
import assert from "node:assert/strict";
import { createInMemoryPublicationStore } from "./inMemoryPublicationStore.mjs";

const attempt = {
  invocationId: "inv-1",
  idempotencyKey: "idem-1",
  answerDigest: "sha256:synthetic",
  progressRevision: "p-4",
  authorizationRevision: "a-2",
};

function setup(revisions = { progressRevision: "p-4", authorizationRevision: "a-2" }) {
  let id = 0;
  const store = createInMemoryPublicationStore({
    readCurrentRevisions: () => revisions,
    makeReceiptId: () => `receipt-${++id}`,
  });
  return { store, revisions };
}

test("commits once and returns the same receipt for an identical retry", () => {
  const { store } = setup();
  const first = store.publish(attempt, "synthetic answer");
  const second = store.publish(attempt, "synthetic answer");
  assert.equal(first.outcome, "committed");
  assert.deepEqual(second, first);
  assert.equal(store.reconcile(attempt).receipt.receiptId, first.receipt.receiptId);
});

test("rejects reuse of an idempotency key with changed binding", () => {
  const { store } = setup();
  store.publish(attempt, "synthetic answer");
  const changed = { ...attempt, answerDigest: "sha256:other" };
  assert.deepEqual(store.publish(changed, "different"), {
    outcome: "conflict", retryable: false, reason: "idempotency_key_reused",
  });
});

test("fails closed when progress or authorization revision is stale", () => {
  const { store } = setup({ progressRevision: "p-5", authorizationRevision: "a-2" });
  assert.deepEqual(store.publish(attempt, "synthetic answer"), {
    outcome: "not_committed", retryable: false, reason: "stale_revision",
  });
  assert.equal(store.reconcile(attempt).outcome, "unknown");
});

test("does not commit when cancelled before publication", () => {
  const { store } = setup();
  const controller = new AbortController();
  controller.abort();
  assert.equal(store.publish(attempt, "synthetic answer", controller.signal).outcome, "not_committed");
  assert.equal(store.reconcile(attempt).outcome, "unknown");
});

test("reconciliation is read-only and repeatable", () => {
  const { store } = setup();
  assert.equal(store.reconcile(attempt).outcome, "unknown");
  assert.equal(store.reconcile(attempt).outcome, "unknown");
  assert.equal(store.publish(attempt, "synthetic answer").outcome, "committed");
  const first = store.reconcile(attempt);
  const second = store.reconcile(attempt);
  assert.deepEqual(second, first);
});

test("rejects malformed bindings without throwing", () => {
  const { store } = setup();
  assert.equal(store.publish({ ...attempt, progressRevision: "" }, "x").outcome, "invalid");
});
