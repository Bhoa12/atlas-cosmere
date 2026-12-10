'use strict';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function requireString(value, name) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    throw new TypeError(name + ' must be a non-empty canonical string');
  }
  return value;
}

function validateManifest(manifest) {
  if (!isRecord(manifest)) throw new TypeError('manifest must be an object');
  const workId = requireString(manifest.workId, 'manifest.workId');
  const editionId = requireString(manifest.editionId, 'manifest.editionId');
  const revision = requireString(manifest.revision, 'manifest.revision');
  if (!Array.isArray(manifest.chapterIds) || manifest.chapterIds.length === 0) {
    throw new TypeError('manifest.chapterIds must be a non-empty array');
  }
  const ids = new Set();
  manifest.chapterIds.forEach((id, index) => {
    requireString(id, 'chapterIds[' + index + ']');
    if (ids.has(id)) throw new TypeError('chapterIds must be unique');
    ids.add(id);
  });
  return { workId, editionId, revision, chapterIds: manifest.chapterIds.slice() };
}

function evaluateEvidenceScope({ manifest, session, evidence, grants = [] }) {
  const m = validateManifest(manifest);
  if (!isRecord(session) || !isRecord(evidence)) throw new TypeError('session and evidence must be objects');
  if (session.workId !== m.workId || session.editionId !== m.editionId ||
      session.manifestRevision !== m.revision) {
    return { allowed: false, reason: 'SESSION_MANIFEST_MISMATCH' };
  }
  const cursor = session.completedThrough;
  if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor >= m.chapterIds.length) {
    return { allowed: false, reason: 'INVALID_READING_CURSOR' };
  }
  if (!Number.isSafeInteger(evidence.chapterOrdinal) || evidence.chapterOrdinal < 0 ||
      evidence.chapterOrdinal >= m.chapterIds.length ||
      evidence.chapterId !== m.chapterIds[evidence.chapterOrdinal]) {
    return { allowed: false, reason: 'INVALID_EVIDENCE_LOCATOR' };
  }

  if (evidence.workId === m.workId && evidence.editionId === m.editionId) {
    return evidence.chapterOrdinal <= cursor
      ? { allowed: true, reason: 'WITHIN_READING_SCOPE' }
      : { allowed: false, reason: 'FUTURE_CHAPTER' };
  }

  if (!Array.isArray(grants)) throw new TypeError('grants must be an array');
  const grant = grants.find(g => isRecord(g) && g.workId === evidence.workId &&
    g.editionId === evidence.editionId && g.manifestRevision === evidence.manifestRevision);
  if (!grant || !Number.isSafeInteger(grant.completedThrough) ||
      !Array.isArray(grant.chapterIds) ||
      !Number.isSafeInteger(evidence.chapterOrdinal) ||
      evidence.chapterOrdinal < 0 || evidence.chapterOrdinal >= grant.chapterIds.length ||
      evidence.chapterOrdinal > grant.completedThrough ||
      grant.chapterIds[evidence.chapterOrdinal] !== evidence.chapterId) {
    return { allowed: false, reason: 'CROSS_WORK_NOT_AUTHORIZED' };
  }
  return { allowed: true, reason: 'EXPLICIT_CROSS_WORK_GRANT' };
}

function filterEvidenceScope(input) {
  if (!Array.isArray(input.evidence)) throw new TypeError('evidence must be an array');
  const allowed = [], rejected = [];
  for (const item of input.evidence) {
    const decision = evaluateEvidenceScope({ ...input, evidence: item });
    (decision.allowed ? allowed : rejected).push({ evidence: item, reason: decision.reason });
  }
  return { allowed, rejected };
}

module.exports = { evaluateEvidenceScope, filterEvidenceScope, validateManifest };
