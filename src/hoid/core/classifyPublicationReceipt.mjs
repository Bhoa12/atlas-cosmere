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

function isPlainRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Read only own data properties. Never invoke caller-supplied getters.
function hasSafeOwnDataProperties(value, keys) {
  if (!isPlainRecord(value)) return false;
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return false;
  }
  return true;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}

function hasBindings(value) {
  return hasSafeOwnDataProperties(value, BINDINGS) &&
    BINDINGS.every((key) => isNonEmptyString(
      Object.getOwnPropertyDescriptor(value, key).value,
    ));
}

function ownValue(value, key) {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor?.value;
}

export function classifyPublicationReceipt(attempt, receipt) {
  if (!hasBindings(attempt) ||
      !hasSafeOwnDataProperties(receipt, [...BINDINGS, "status"])) {
    return { outcome: "invalid", retryable: false, reason: "invalid_contract" };
  }

  if (BINDINGS.some((key) => ownValue(receipt, key) !== ownValue(attempt, key))) {
    return { outcome: "conflict", retryable: false, reason: "binding_mismatch" };
  }

  switch (ownValue(receipt, "status")) {
    case "committed":
      if (!hasSafeOwnDataProperties(receipt, ["receiptId"]) ||
          !isNonEmptyString(ownValue(receipt, "receiptId"))) {
        return { outcome: "invalid", retryable: false, reason: "missing_receipt_id" };
      }
      return {
        outcome: "committed",
        retryable: false,
        receiptId: ownValue(receipt, "receiptId"),
      };
    case "not_committed":
      if (!hasSafeOwnDataProperties(receipt, ["reason"]) ||
          !isNonEmptyString(ownValue(receipt, "reason"))) {
        return { outcome: "invalid", retryable: false, reason: "missing_rejection_reason" };
      }
      return {
        outcome: "not_committed",
        retryable: true,
        reason: ownValue(receipt, "reason"),
        idempotencyKey: ownValue(attempt, "idempotencyKey"),
      };
    case "unknown":
      return { outcome: "unknown", retryable: false, reason: "reconciliation_required" };
    default:
      return { outcome: "invalid", retryable: false, reason: "unknown_receipt_status" };
  }
}
