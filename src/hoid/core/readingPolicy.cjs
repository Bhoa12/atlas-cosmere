'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function isRecord(value) {
  return value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function requirePositiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError(name + ' must be a positive safe integer');
  }
}

function normalizeProgress(progress) {
  if (!isRecord(progress)) throw new TypeError('progress must be a plain record');
  const keys = ['workId', 'editionId', 'manifestRevision', 'progressRevision', 'completedOrdinal'];
  if (Object.keys(progress).length !== keys.length || keys.some(k => !hasOwn(progress, k))) {
    throw new TypeError('progress has an invalid shape');
  }
  for (const key of ['workId', 'editionId', 'manifestRevision']) {
    if (typeof progress[key] !== 'string' || progress[key].trim() === '') {
      throw new TypeError(key + ' must be a non-empty string');
    }
  }
  requirePositiveInteger(progress.progressRevision, 'progressRevision');
  if (!Number.isSafeInteger(progress.completedOrdinal) || progress.completedOrdinal < 0) {
    throw new TypeError('completedOrdinal must be a non-negative safe integer');
  }
  return Object.freeze({
    workId: progress.workId,
    editionId: progress.editionId,
    manifestRevision: progress.manifestRevision,
    progressRevision: progress.progressRevision,
    completedOrdinal: progress.completedOrdinal
  });
}

function normalizeGrant(grant) {
  if (!isRecord(grant)) throw new TypeError('grant must be a plain record');
  const keys = ['workId', 'editionId', 'manifestRevision', 'progressRevision', 'completedOrdinal'];
  if (Object.keys(grant).length !== keys.length || keys.some(k => !hasOwn(grant, k))) {
    throw new TypeError('grant has an invalid shape');
  }
  return normalizeProgress(grant);
}

/**
 * Authorizes evidence against a reader-owned progress snapshot.
 * Cross-work access is never inferred: each additional work needs an explicit,
 * independently versioned grant. Unknown or malformed data fails closed.
 */
function authorizeEvidence({ evidence, activeProgress, grants = [] } = {}) {
  const active = normalizeProgress(activeProgress);
  if (!isRecord(evidence)) return Object.freeze({ allowed: false, reason: 'invalid-evidence' });

  const required = ['evidenceId', 'workId', 'editionId', 'manifestRevision', 'chapterOrdinal'];
  if (Object.keys(evidence).length !== required.length ||
      required.some(k => !hasOwn(evidence, k))) {
    return Object.freeze({ allowed: false, reason: 'invalid-evidence' });
  }
  if (required.slice(0, 4).some(k => typeof evidence[k] !== 'string' || evidence[k].trim() === '') ||
      !Number.isSafeInteger(evidence.chapterOrdinal) || evidence.chapterOrdinal < 1) {
    return Object.freeze({ allowed: false, reason: 'invalid-evidence' });
  }

  let scope = null;
  if (evidence.workId === active.workId && evidence.editionId === active.editionId) {
    scope = active;
  } else {
    if (!Array.isArray(grants)) return Object.freeze({ allowed: false, reason: 'invalid-grants' });
    for (const candidate of grants) {
      let grant;
      try { grant = normalizeGrant(candidate); } catch { continue; }
      if (grant.workId === evidence.workId && grant.editionId === evidence.editionId) {
        scope = grant;
        break;
      }
    }
  }

  if (!scope) return Object.freeze({ allowed: false, reason: 'work-or-edition-not-authorized' });
  if (evidence.manifestRevision !== scope.manifestRevision) {
    return Object.freeze({ allowed: false, reason: 'manifest-revision-mismatch' });
  }
  if (evidence.chapterOrdinal > scope.completedOrdinal) {
    return Object.freeze({ allowed: false, reason: 'chapter-ahead-of-progress' });
  }
  return Object.freeze({
    allowed: true,
    reason: 'authorized',
    evidenceId: evidence.evidenceId,
    workId: evidence.workId,
    editionId: evidence.editionId,
    chapterOrdinal: evidence.chapterOrdinal,
    progressRevision: scope.progressRevision
  });
}

function filterAuthorizedEvidence(input) {
  if (!isRecord(input) || !Array.isArray(input.evidence)) {
    throw new TypeError('input.evidence must be an array');
  }
  const allowed = [];
  const rejected = [];
  for (const item of input.evidence) {
    const decision = authorizeEvidence({
      evidence: item,
      activeProgress: input.activeProgress,
      grants: input.grants || []
    });
    (decision.allowed ? allowed : rejected).push(decision);
  }
  return Object.freeze({
    allowed: Object.freeze(allowed),
    rejected: Object.freeze(rejected)
  });
}

module.exports = { normalizeProgress, authorizeEvidence, filterAuthorizedEvidence };
