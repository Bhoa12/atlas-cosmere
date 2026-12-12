'use strict';

const INVALID = 'INVALID_PROGRESS_CONTEXT';
const DENIED = 'PROGRESS_INSUFFICIENT';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
function positiveInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Validates shape and provenance of a server-issued progress envelope.
 * Authenticity is only established when the caller supplies a verifier that
 * checks the signature against a trusted server key. This module has no key
 * management and deliberately does not trust client-side progress.
 */
function validateTrustedProgress(snapshot, verifySignature) {
  if (!isRecord(snapshot) || typeof verifySignature !== 'function') {
    return { status: INVALID, reason: 'MISSING_VERIFIER_OR_SNAPSHOT' };
  }
  const required = ['schemaVersion', 'readerId', 'revision', 'issuedAt', 'works', 'signature'];
  if (required.some((key) => !(key in snapshot))) {
    return { status: INVALID, reason: 'MISSING_FIELD' };
  }
  if (snapshot.schemaVersion !== 1 || !nonEmpty(snapshot.readerId) ||
      !positiveInteger(snapshot.revision) || !nonEmpty(snapshot.issuedAt) ||
      !Number.isFinite(Date.parse(snapshot.issuedAt)) || !Array.isArray(snapshot.works) ||
      snapshot.works.length === 0 || !nonEmpty(snapshot.signature)) {
    return { status: INVALID, reason: 'MALFORMED_ENVELOPE' };
  }
  const seen = new Set();
  for (const work of snapshot.works) {
    if (!isRecord(work) || !nonEmpty(work.workId) || !nonEmpty(work.editionId) ||
        !nonEmpty(work.manifestRevision) || !positiveInteger(work.completedThroughChapter)) {
      return { status: INVALID, reason: 'MALFORMED_WORK_PROGRESS' };
    }
    const key = [work.workId, work.editionId, work.manifestRevision].join('\u0000');
    if (seen.has(key)) return { status: INVALID, reason: 'DUPLICATE_WORK_PROGRESS' };
    seen.add(key);
  }
  let verified = false;
  try {
    verified = verifySignature(snapshot) === true;
  } catch (_) {
    verified = false;
  }
  if (!verified) return { status: INVALID, reason: 'UNVERIFIED_SIGNATURE' };
  return { status: 'VALID', readerId: snapshot.readerId, revision: snapshot.revision };
}

/**
 * Requires exact snapshot revision to avoid publishing against stale progress.
 * Every dependency must match work, edition and manifest exactly.
 */
function authorizeTrustedProgress(snapshot, dependencies, expectedRevision, verifySignature) {
  const validation = validateTrustedProgress(snapshot, verifySignature);
  if (validation.status !== 'VALID') return validation;
  if (!positiveInteger(expectedRevision) || snapshot.revision !== expectedRevision) {
    return { status: INVALID, reason: 'STALE_PROGRESS_REVISION' };
  }
  if (!Array.isArray(dependencies) || dependencies.length === 0) {
    return { status: INVALID, reason: 'MISSING_DISCLOSURE_FRONTIER' };
  }
  const seen = new Set();
  for (const dep of dependencies) {
    if (!isRecord(dep) || !nonEmpty(dep.workId) || !nonEmpty(dep.editionId) ||
        !nonEmpty(dep.manifestRevision) || !positiveInteger(dep.throughChapter) ||
        dep.throughChapter === 0) {
      return { status: INVALID, reason: 'MALFORMED_DEPENDENCY' };
    }
    const key = [dep.workId, dep.editionId, dep.manifestRevision].join('\u0000');
    if (seen.has(key)) return { status: INVALID, reason: 'DUPLICATE_DEPENDENCY' };
    seen.add(key);
    const progress = snapshot.works.find((item) =>
      item.workId === dep.workId && item.editionId === dep.editionId &&
      item.manifestRevision === dep.manifestRevision);
    if (!progress || progress.completedThroughChapter < dep.throughChapter) {
      return { status: DENIED, reason: 'DEPENDENCY_NOT_REACHED', workId: dep.workId };
    }
  }
  return { status: 'AUTHORIZED', readerId: snapshot.readerId, revision: snapshot.revision };
}

module.exports = { validateTrustedProgress, authorizeTrustedProgress };
