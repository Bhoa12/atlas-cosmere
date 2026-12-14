'use strict';

const RECEIPT_KEYS = [
  'readerId', 'workId', 'editionId', 'manifestDigest',
  'progressRevision', 'evidenceDigest', 'decisionId'
];

function plainRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(label + ' must be a plain record');
  }
  return value;
}

function readExactRecord(value, keys, label) {
  plainRecord(value, label);
  const own = Reflect.ownKeys(value);
  if (own.length !== keys.length || own.some((key) => typeof key !== 'string' || !keys.includes(key))) {
    throw new TypeError(label + ' has missing or unknown fields');
  }
  const output = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' must not contain accessors');
    }
    output[key] = descriptor.value;
  }
  return output;
}

function requireNonEmptyString(value, label) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 256 ||
      value.trim() !== value || /\p{Cc}/u.test(value)) {
    throw new TypeError(label + ' is invalid');
  }
  return value;
}

/**
 * Publishes an already-generated answer only if its authorization receipt still
 * matches the locked, server-side progress row. The repository MUST implement
 * transaction() and lockProgressForUpdate()/insertAnswer() on the same DB
 * transaction/connection. This function never trusts a reader ID from request data.
 */
async function publishIfProgressCurrent({ repository, authenticatedReaderId, receipt, answer, idempotencyKey }) {
  if (!repository || typeof repository.transaction !== 'function') {
    throw new TypeError('repository.transaction is required');
  }
  const readerId = requireNonEmptyString(authenticatedReaderId, 'authenticatedReaderId');
  const proof = readExactRecord(receipt, RECEIPT_KEYS, 'authorization receipt');
  for (const key of RECEIPT_KEYS) {
    if (key === 'progressRevision') continue;
    requireNonEmptyString(proof[key], 'receipt.' + key);
  }
  if (!Number.isSafeInteger(proof.progressRevision) || proof.progressRevision < 1) {
    throw new TypeError('receipt.progressRevision must be a positive safe integer');
  }
  if (proof.readerId !== readerId) throw new Error('receipt reader does not match authenticated session');
  if (typeof answer !== 'string' || answer.length < 1 || answer.length > 100000) {
    throw new TypeError('answer must be a non-empty bounded string');
  }
  const key = requireNonEmptyString(idempotencyKey, 'idempotencyKey');

  return repository.transaction(async (tx) => {
    if (!tx || typeof tx.lockProgressForUpdate !== 'function' ||
        typeof tx.insertAnswer !== 'function') {
      throw new TypeError('transaction must provide lockProgressForUpdate and insertAnswer');
    }
    const current = await tx.lockProgressForUpdate({
      readerId,
      workId: proof.workId,
      editionId: proof.editionId
    });
    if (!current) return Object.freeze({ status: 'progress_missing' });
    if (current.readerId !== readerId || current.workId !== proof.workId ||
        current.editionId !== proof.editionId ||
        current.manifestDigest !== proof.manifestDigest ||
        current.revision !== proof.progressRevision) {
      return Object.freeze({ status: 'stale_progress' });
    }
    const stored = await tx.insertAnswer({
      readerId,
      workId: proof.workId,
      editionId: proof.editionId,
      progressRevision: proof.progressRevision,
      manifestDigest: proof.manifestDigest,
      evidenceDigest: proof.evidenceDigest,
      decisionId: proof.decisionId,
      idempotencyKey: key,
      answer
    });
    return Object.freeze({ status: 'published', answerId: stored.id });
  });
}

module.exports = { publishIfProgressCurrent };
