/**
 * Classifies an authoritative publication receipt against the exact attempt.
 * This module does not authenticate receipts; the caller must obtain/verify
 * them through the storage adapter before invoking this function.
 */
const BINDINGS = [
  "invocationId",
  "idempotencyKey",
  "answerDigest",
  "progressRevision",
  "authorizationRevision",
];

function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}

function hasBindings(value) {
  return value !== null && typeof value === "object" &&
    BINDINGS.every((key) => isNonEmptyString(value[key]));
}

export function classifyPublicationReceipt(attempt, receipt) {
  if (!hasBindings(attempt) || !receipt || typeof receipt !== "object") {
    return { outcome: "invalid", retryable: false, reason: "invalid_contract" };
  }

  if (BINDINGS.some((key) => receipt[key] !== attempt[key])) {
    return { outcome: "conflict", retryable: false, reason: "binding_mismatch" };
  }

  switch (receipt.status) {
    case "committed":
      if (!isNonEmptyString(receipt.receiptId)) {
        return { outcome: "invalid", retryable: false, reason: "missing_receipt_id" };
      }
      return {
        outcome: "committed",
        retryable: false,
        receiptId: receipt.receiptId,
      };
    case "not_committed":
      if (!isNonEmptyString(receipt.reason)) {
        return { outcome: "invalid", retryable: false, reason: "missing_rejection_reason" };
      }
      return {
        outcome: "not_committed",
        retryable: true,
        reason: receipt.reason,
        idempotencyKey: attempt.idempotencyKey,
      };
    case "unknown":
      return { outcome: "unknown", retryable: false, reason: "reconciliation_required" };
    default:
      return { outcome: "invalid", retryable: false, reason: "unknown_receipt_status" };
  }
}
