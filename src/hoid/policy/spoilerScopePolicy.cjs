'use strict';

/**
 * Conservative, provider-independent spoiler authorization.
 * Ordinals must come from a verified outline; this module never infers reading order.
 */
const DENIAL = Object.freeze({
  INVALID_INPUT: 'invalid_input',
  PROGRESS_MISSING: 'progress_missing',
  WORK_MISMATCH: 'work_mismatch',
  EDITION_MISMATCH: 'edition_mismatch',
  OUTLINE_MISMATCH: 'outline_mismatch',
  UNVERIFIED_EVIDENCE: 'unverified_evidence',
  INVALID_ORDINAL: 'invalid_ordinal',
  BEYOND_PROGRESS: 'beyond_progress',
  CROSS_WORK_NOT_GRANTED: 'cross_work_not_granted',
  STALE_PROGRESS: 'stale_progress'
});

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function safeRecord(value, keys) {
  if (!isRecord(value)) return false;
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== 'string' || !keys.includes(key))) return false;
  return own.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value');
  });
}

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}

/**
 * progress:
 * { workId, editionId, outlineVersion, revision, completedOrdinal,
 *   grants?: [{ workId, editionId, outlineVersion, maxOrdinal }] }
 * evidence:
 * { evidenceId, workId, editionId, outlineVersion, ordinal, verified }
 *
 * A grant is an explicit, user-approved spoiler scope for another work.
 * Absence of a grant always denies cross-work evidence.
 */
function authorizeEvidence(progress, evidence, expectedRevision) {
  const progressKeys = ['workId', 'editionId', 'outlineVersion', 'revision',
    'completedOrdinal', 'grants'];
  const evidenceKeys = ['evidenceId', 'workId', 'editionId', 'outlineVersion',
    'ordinal', 'verified'];

  try {
    if (!safeRecord(progress, progressKeys) || !safeRecord(evidence, evidenceKeys)) {
      return deny(DENIAL.INVALID_INPUT);
    }
    if (!Number.isSafeInteger(progress.revision) || progress.revision < 0 ||
        !Number.isSafeInteger(progress.completedOrdinal) || progress.completedOrdinal < 0 ||
        typeof progress.workId !== 'string' || !progress.workId ||
        typeof progress.editionId !== 'string' || !progress.editionId ||
        typeof progress.outlineVersion !== 'string' || !progress.outlineVersion) {
      return deny(DENIAL.PROGRESS_MISSING);
    }
    if (expectedRevision !== undefined && expectedRevision !== progress.revision) {
      return deny(DENIAL.STALE_PROGRESS);
    }
    if (evidence.verified !== true || typeof evidence.evidenceId !== 'string' ||
        !evidence.evidenceId || !Number.isSafeInteger(evidence.ordinal) ||
        evidence.ordinal < 1 || typeof evidence.outlineVersion !== 'string') {
      return deny(DENIAL.UNVERIFIED_EVIDENCE);
    }

    let maxOrdinal = progress.completedOrdinal;
    if (evidence.workId !== progress.workId) {
      if (!Array.isArray(progress.grants)) return deny(DENIAL.CROSS_WORK_NOT_GRANTED);
      const grant = progress.grants.find((item) =>
        safeRecord(item, ['workId', 'editionId', 'outlineVersion', 'maxOrdinal']) &&
        item.workId === evidence.workId &&
        item.editionId === evidence.editionId &&
        item.outlineVersion === evidence.outlineVersion);
      if (!grant || !Number.isSafeInteger(grant.maxOrdinal) || grant.maxOrdinal < 0) {
        return deny(DENIAL.CROSS_WORK_NOT_GRANTED);
      }
      maxOrdinal = grant.maxOrdinal;
    } else {
      if (evidence.editionId !== progress.editionId) return deny(DENIAL.EDITION_MISMATCH);
      if (evidence.outlineVersion !== progress.outlineVersion) return deny(DENIAL.OUTLINE_MISMATCH);
    }

    if (evidence.ordinal > maxOrdinal) return deny(DENIAL.BEYOND_PROGRESS);
    return Object.freeze({ allowed: true, reason: null, evidenceId: evidence.evidenceId,
      progressRevision: progress.revision });
  } catch {
    // Hostile proxies and reflection failures must never authorize evidence.
    return deny(DENIAL.INVALID_INPUT);
  }
}

module.exports = { DENIAL, authorizeEvidence };
