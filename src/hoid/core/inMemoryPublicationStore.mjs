/**
 * In-memory reference publication store.
 *
 * This demonstrates synchronous idempotency and revision fencing for tests.
 * It is NOT durable, multi-process, authenticated, or production-ready.
 * The caller must compute/verify answerDigest and authenticate persisted receipts.
 */
const BINDINGS = [
  "invocationId",
  "idempotencyKey",
  "answerDigest",
  "progressRevision",
  "authorizationRevision",
];

function isRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function readBinding(record) {
  if (!isRecord(record)) return null;
  const binding = Object.create(null);
  for (const key of BINDINGS) {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value") ||
        typeof descriptor.value !== "string" || descriptor.value.length === 0) {
      return null;
    }
    binding[key] = descriptor.value;
  }
  return binding;
}

function sameBinding(left, right) {
  return BINDINGS.every((key) => left[key] === right[key]);
}

function immutable(value) {
  return Object.freeze(value);
}

export function createInMemoryPublicationStore({ readCurrentRevisions, makeReceiptId }) {
  if (typeof readCurrentRevisions !== "function" ||
      typeof makeReceiptId !== "function") {
    throw new TypeError("readCurrentRevisions and makeReceiptId are required");
  }

  const byIdempotencyKey = new Map();

  function reconcile(attempt) {
    const binding = readBinding(attempt);
    if (!binding) return immutable({ outcome: "invalid", retryable: false });
    const entry = byIdempotencyKey.get(binding.idempotencyKey);
    if (!entry) return immutable({ outcome: "unknown", retryable: false });
    if (!sameBinding(entry.binding, binding)) {
      return immutable({ outcome: "conflict", retryable: false, reason: "binding_mismatch" });
    }
    return immutable({ outcome: "committed", retryable: false, receipt: entry.receipt });
  }

  function publish(attempt, payload, signal) {
    const binding = readBinding(attempt);
    if (!binding || typeof payload !== "string") {
      return immutable({ outcome: "invalid", retryable: false });
    }
    if (signal?.aborted) {
      return immutable({ outcome: "not_committed", retryable: false, reason: "cancelled_before_commit" });
    }

    const existing = byIdempotencyKey.get(binding.idempotencyKey);
    if (existing) {
      if (!sameBinding(existing.binding, binding)) {
        return immutable({ outcome: "conflict", retryable: false, reason: "idempotency_key_reused" });
      }
      return immutable({ outcome: "committed", retryable: false, receipt: existing.receipt });
    }

    // Read and compare immediately before the synchronous commit section.
    // In a real adapter this comparison and insert must share one DB transaction.
    const current = readCurrentRevisions();
    if (!isRecord(current) ||
        current.progressRevision !== binding.progressRevision ||
        current.authorizationRevision !== binding.authorizationRevision) {
      return immutable({ outcome: "not_committed", retryable: false, reason: "stale_revision" });
    }

    const receipt = immutable({
      ...binding,
      status: "committed",
      receiptId: makeReceiptId(),
    });
    byIdempotencyKey.set(binding.idempotencyKey, { binding, payload, receipt });
    return immutable({ outcome: "committed", retryable: false, receipt });
  }

  return immutable({ publish, reconcile });
}
