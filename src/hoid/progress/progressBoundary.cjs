'use strict';

/**
 * Pure authorization boundary. Cryptographic verification and persistence are
 * injected by the server; client-supplied progress is never trusted directly.
 */
const DENY = Object.freeze({
  INVALID_CONTEXT: 'INVALID_CONTEXT',
  UNVERIFIED_PROGRESS: 'UNVERIFIED_PROGRESS',
  STALE_REVISION: 'STALE_REVISION',
  UNKNOWN_WORK: 'UNKNOWN_WORK',
  MANIFEST_MISMATCH: 'MANIFEST_MISMATCH',
  INSUFFICIENT_PROGRESS: 'INSUFFICIENT_PROGRESS'
});

function deny(code) {
  return Object.freeze({ authorized: false, code });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 160;
}

function validateSnapshot(snapshot, catalog) {
  if (!isRecord(snapshot) || !isRecord(catalog) ||
      !validId(snapshot.readerId) ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1 ||
      !Array.isArray(snapshot.works) || snapshot.works.length === 0) {
    return deny(DENY.INVALID_CONTEXT);
  }

  const seen = new Set();
  for (const work of snapshot.works) {
    if (!isRecord(work) || !validId(work.workId) ||
        !validId(work.editionId) || !validId(work.manifestRevision) ||
        !Number.isSafeInteger(work.completedThroughChapter) ||
        work.completedThroughChapter < 0 || seen.has(work.workId)) {
      return deny(DENY.INVALID_CONTEXT);
    }
    seen.add(work.workId);
    const expected = catalog[work.workId];
    if (!expected) return deny(DENY.UNKNOWN_WORK);
    if (expected.editionId !== work.editionId ||
        expected.manifestRevision !== work.manifestRevision) {
      return deny(DENY.MANIFEST_MISMATCH);
    }
    if (work.completedThroughChapter > expected.maxChapter) {
      return deny(DENY.INVALID_CONTEXT);
    }
  }
  return Object.freeze({ valid: true });
}

/**
 * snapshotEnvelope: { snapshot, signature, keyId }
 * verifyEnvelope: trusted server-side signature verifier (sync, fail closed)
 * expectedRevision: latest persisted revision read by the caller immediately
 * before authorization/publication.
 */
function authorizeProgress({
  snapshotEnvelope, catalog, requirements, expectedRevision, verifyEnvelope
}) {
  if (!isRecord(snapshotEnvelope) || !isRecord(snapshotEnvelope.snapshot) ||
      typeof snapshotEnvelope.signature !== 'string' ||
      !validId(snapshotEnvelope.keyId) ||
      typeof verifyEnvelope !== 'function' ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 1 ||
      !Array.isArray(requirements) || requirements.length === 0) {
    return deny(DENY.INVALID_CONTEXT);
  }

  let verified = false;
  try {
    verified = verifyEnvelope(snapshotEnvelope) === true;
  } catch (_) {
    verified = false;
  }
  if (!verified) return deny(DENY.UNVERIFIED_PROGRESS);

  const snapshot = snapshotEnvelope.snapshot;
  const validation = validateSnapshot(snapshot, catalog);
  if (!validation.valid) return validation;
  if (snapshot.revision !== expectedRevision) return deny(DENY.STALE_REVISION);

  const byWork = new Map(snapshot.works.map(work => [work.workId, work]));
  const required = new Set();
  for (const item of requirements) {
    if (!isRecord(item) || !validId(item.workId) ||
        !validId(item.editionId) || !validId(item.manifestRevision) ||
        !Number.isSafeInteger(item.throughChapter) || item.throughChapter < 0 ||
        required.has(item.workId)) {
      return deny(DENY.INVALID_CONTEXT);
    }
    required.add(item.workId);
    const work = byWork.get(item.workId);
    if (!work) return deny(DENY.INSUFFICIENT_PROGRESS);
    if (work.editionId !== item.editionId ||
        work.manifestRevision !== item.manifestRevision) {
      return deny(DENY.MANIFEST_MISMATCH);
    }
    if (work.completedThroughChapter < item.throughChapter) {
      return deny(DENY.INSUFFICIENT_PROGRESS);
    }
  }

  return Object.freeze({
    authorized: true,
    code: 'AUTHORIZED',
    readerId: snapshot.readerId,
    revision: snapshot.revision
  });
}

module.exports = { DENY, validateSnapshot, authorizeProgress };
