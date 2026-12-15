'use strict';

/**
 * Cross-work authorization gate.
 * This module makes no chronology or publication-order inferences.
 * Missing, stale, or unverified scope data always denies publication.
 */
function deny(code) {
  return Object.freeze({ allowed: false, code });
}

function authorizeClaim(claim, progressByWork, catalogByWork) {
  if (!claim || typeof claim !== 'object' || !Array.isArray(claim.dependencies) || claim.dependencies.length === 0) {
    return deny('INVALID_DEPENDENCIES');
  }
  if (!progressByWork || !catalogByWork || typeof progressByWork !== 'object' || typeof catalogByWork !== 'object') {
    return deny('MISSING_AUTHORITY');
  }

  const seen = new Set();
  for (const dep of claim.dependencies) {
    if (!dep || typeof dep.workId !== 'string' || !dep.workId ||
        typeof dep.editionId !== 'string' || !dep.editionId ||
        !Number.isSafeInteger(dep.maxUnitOrdinal) || dep.maxUnitOrdinal < 0) {
      return deny('INVALID_DEPENDENCY');
    }
    const key = dep.workId + '\u0000' + dep.editionId;
    if (seen.has(key)) return deny('DUPLICATE_DEPENDENCY');
    seen.add(key);

    const work = catalogByWork[dep.workId];
    if (!work || work.status !== 'verified' || !Array.isArray(work.editions)) {
      return deny('UNKNOWN_OR_UNVERIFIED_WORK');
    }
    const edition = work.editions.find(x => x && x.editionId === dep.editionId && x.status === 'verified');
    if (!edition || !Number.isSafeInteger(edition.unitCount) || dep.maxUnitOrdinal >= edition.unitCount) {
      return deny('UNKNOWN_OR_UNVERIFIED_EDITION');
    }

    const progress = progressByWork[dep.workId];
    if (!progress || progress.status !== 'verified' || progress.editionId !== dep.editionId ||
        !Number.isSafeInteger(progress.unitOrdinal) || progress.unitOrdinal < 0) {
      return deny('PROGRESS_UNKNOWN_OR_STALE');
    }
    if (progress.unitOrdinal < dep.maxUnitOrdinal) return deny('BEYOND_READER_PROGRESS');
  }

  return Object.freeze({ allowed: true, code: 'AUTHORIZED' });
}

module.exports = { authorizeClaim };
