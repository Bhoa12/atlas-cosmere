'use strict';

/**
 * Conservative evidence authorization.
 * Chapter positions are manifest ordinals, never guessed from display labels.
 * Cross-work access requires an explicit grant for the exact edition.
 */

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 200;
}

function authorizeEvidenceScope({ progress, evidence, grants = [] } = {}) {
  if (!isRecord(progress) || !isRecord(evidence) || !Array.isArray(grants)) {
    return { allowed: false, reason: 'invalid-input' };
  }

  const { workId, editionId, completedOrdinal, revision } = progress;
  const { id, workId: evidenceWork, editionId: evidenceEdition, chapterOrdinal } = evidence;

  if (!validId(workId) || !validId(editionId) || !validId(id) ||
      !Number.isSafeInteger(completedOrdinal) || completedOrdinal < 0 ||
      !validId(revision) || !validId(evidenceWork) || !validId(evidenceEdition) ||
      !Number.isSafeInteger(chapterOrdinal) || chapterOrdinal < 0) {
    return { allowed: false, reason: 'invalid-or-unverified-location' };
  }

  if (workId === evidenceWork && editionId === evidenceEdition) {
    return chapterOrdinal <= completedOrdinal
      ? { allowed: true, reason: 'within-reader-progress', evidenceId: id }
      : { allowed: false, reason: 'future-chapter' };
  }

  const grant = grants.find((item) =>
    isRecord(item) &&
    item.workId === evidenceWork &&
    item.editionId === evidenceEdition &&
    Number.isSafeInteger(item.maxChapterOrdinal) &&
    item.maxChapterOrdinal >= 0
  );

  if (!grant) return { allowed: false, reason: 'cross-work-not-authorized' };

  return chapterOrdinal <= grant.maxChapterOrdinal
    ? { allowed: true, reason: 'explicit-cross-work-grant', evidenceId: id }
    : { allowed: false, reason: 'beyond-cross-work-grant' };
}

function filterAuthorizedEvidence(input) {
  if (!isRecord(input) || !Array.isArray(input.evidence)) {
    return { allowed: [], rejected: [{ reason: 'invalid-input' }] };
  }
  const allowed = [];
  const rejected = [];
  for (const item of input.evidence) {
    const decision = authorizeEvidenceScope({
      progress: input.progress,
      evidence: item,
      grants: input.grants || []
    });
    if (decision.allowed) allowed.push(Object.freeze({ ...item }));
    else rejected.push({ evidenceId: isRecord(item) ? item.id : undefined, reason: decision.reason });
  }
  return { allowed: Object.freeze(allowed), rejected: Object.freeze(rejected) };
}

module.exports = { authorizeEvidenceScope, filterAuthorizedEvidence };
