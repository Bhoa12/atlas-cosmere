/**
 * Canonical, provider-neutral command for the final durable publication port.
 *
 * This module validates binding metadata only. It does not authenticate a
 * reader, authorize evidence, verify claim semantics, or implement a database
 * transaction. The persistence adapter MUST re-check every expected field
 * and the evidence grant inside the same transaction that inserts the answer.
 */
const FENCE_TEXT = [
  "readerId", "bookId", "editionId", "manifestDigest", "evidenceSetDigest"
];
const FENCE_REVISION = [
  "progressRevision", "chapterOrdinal", "authorizationRevision",
  "sourceCatalogRevision"
];
const GRANT_TEXT = [
  "id", "readerId", "bookId", "editionId", "evidenceSetDigest"
];

function plainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
    throw new TypeError("invalid_publication_context");
  }
  return descriptor.value;
}

function readRecord(input, textFields, revisionFields, errorCode) {
  if (!plainRecord(input)) throw new TypeError(errorCode);
  const allowed = new Set([...textFields, ...revisionFields]);
  if (Reflect.ownKeys(input).some(key => typeof key !== "string" || !allowed.has(key))) {
    throw new TypeError(errorCode);
  }
  const output = Object.create(null);
  for (const key of allowed) output[key] = ownData(input, key);
  for (const key of textFields) {
    if (typeof output[key] !== "string" || output[key].trim().length === 0) {
      throw new TypeError(errorCode);
    }
  }
  for (const key of revisionFields) {
    if (!Number.isSafeInteger(output[key]) || output[key] < 0) {
      throw new TypeError(errorCode);
    }
  }
  return output;
}

/**
 * Construct the only supported command shape for the durable publisher.
 * The evidence grant is server-issued and must match the exact generation
 * fence; a model or client must never construct or modify it.
 */
export function buildCanonicalPublicationCommand({ fence, evidenceGrant, answer }) {
  const captured = readRecord(
    fence,
    FENCE_TEXT,
    FENCE_REVISION,
    "invalid_publication_context"
  );
  const grant = readRecord(
    evidenceGrant,
    GRANT_TEXT,
    [],
    "invalid_evidence_grant"
  );
  if (grant.readerId !== captured.readerId ||
      grant.bookId !== captured.bookId ||
      grant.editionId !== captured.editionId ||
      grant.evidenceSetDigest !== captured.evidenceSetDigest) {
    throw new TypeError("evidence_grant_context_mismatch");
  }
  if (!plainRecord(answer)) throw new TypeError("invalid_answer_candidate");
  const answerText = ownData(answer, "text");
  const answerDigest = ownData(answer, "digest");
  if (typeof answerText !== "string" || answerText.trim().length === 0 ||
      typeof answerDigest !== "string" || answerDigest.trim().length === 0) {
    throw new TypeError("invalid_answer_candidate");
  }

  return Object.freeze({
    scope: Object.freeze({
      readerId: captured.readerId,
      workId: captured.bookId,
      editionId: captured.editionId
    }),
    expected: Object.freeze({
      manifestDigest: captured.manifestDigest,
      progressRevision: captured.progressRevision,
      chapterOrdinal: captured.chapterOrdinal,
      authorizationRevision: captured.authorizationRevision,
      sourceCatalogRevision: captured.sourceCatalogRevision,
      evidenceSetDigest: captured.evidenceSetDigest
    }),
    evidenceGrantId: grant.id,
    answer: Object.freeze({ text: answerText, digest: answerDigest })
  });
}
