'use strict';

const DENIED = (reason) => Object.freeze({ allowed: false, reason });

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const keys = Reflect.ownKeys(value);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of keys) {
    if (typeof key !== 'string') return false;
    const descriptor = descriptors[key];
    if (!('value' in descriptor) || !descriptor.enumerable) return false;
    if (!['workId', 'editionId', 'lastCompletedOrdinal', 'revision',
          'chapterOrdinal', 'locatorVerified', 'sourceVerified',
          'progressRevision'].includes(key)) return false;
  }
  return true;
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 160 &&
    value.trim() === value;
}

/**
 * Structural spoiler gate. This is necessary but not sufficient: semantic
 * spoiler detection and final-output validation must run after generation.
 */
function authorizeEvidenceForProgress(progress, evidence) {
  try {
    if (!isRecord(progress) || !isRecord(evidence)) return DENIED('invalid_input');
    const p = {
      workId: progress.workId,
      editionId: progress.editionId,
      lastCompletedOrdinal: progress.lastCompletedOrdinal,
      revision: progress.revision
    };
    const e = {
      workId: evidence.workId,
      editionId: evidence.editionId,
      chapterOrdinal: evidence.chapterOrdinal,
      locatorVerified: evidence.locatorVerified,
      sourceVerified: evidence.sourceVerified,
      progressRevision: evidence.progressRevision
    };

    if (!validId(p.workId) || !validId(p.editionId) ||
        !Number.isSafeInteger(p.lastCompletedOrdinal) || p.lastCompletedOrdinal < 0 ||
        !Number.isSafeInteger(p.revision) || p.revision < 0) {
      return DENIED('invalid_progress');
    }
    if (!validId(e.workId) || !validId(e.editionId) ||
        !Number.isSafeInteger(e.chapterOrdinal) || e.chapterOrdinal < 1) {
      return DENIED('invalid_evidence');
    }
    if (p.workId !== e.workId) return DENIED('work_mismatch');
    if (p.editionId !== e.editionId) return DENIED('edition_mismatch');
    if (e.progressRevision !== p.revision) return DENIED('stale_progress');
    if (e.sourceVerified !== true || e.locatorVerified !== true) {
      return DENIED('unverified_source_or_locator');
    }
    if (e.chapterOrdinal > p.lastCompletedOrdinal) return DENIED('beyond_progress');
    return Object.freeze({ allowed: true, reason: 'within_verified_progress' });
  } catch {
    return DENIED('inspection_failed');
  }
}

module.exports = { authorizeEvidenceForProgress };
