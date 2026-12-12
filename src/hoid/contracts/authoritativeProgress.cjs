'use strict';

const INVALID = 'INVALID_PROGRESS_CONTEXT';
const BLOCKED = 'PROGRESS_INSUFFICIENT';

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isChapter(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validateProgressSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return { ok: false, code: INVALID };
  if (snapshot.schemaVersion !== 1 || !nonEmpty(snapshot.readerId)) return { ok: false, code: INVALID };
  if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1) return { ok: false, code: INVALID };
  if (!Array.isArray(snapshot.works) || snapshot.works.length === 0) return { ok: false, code: INVALID };

  const seen = new Set();
  for (const work of snapshot.works) {
    if (!work || !nonEmpty(work.workId) || !nonEmpty(work.editionId) ||
        !nonEmpty(work.manifestRevision) || !isChapter(work.completedThroughChapter)) {
      return { ok: false, code: INVALID };
    }
    const key = [work.workId, work.editionId, work.manifestRevision].join('\u0000');
    if (seen.has(key)) return { ok: false, code: INVALID };
    seen.add(key);
  }
  return { ok: true };
}

function authorizeProgress(snapshot, frontier) {
  const valid = validateProgressSnapshot(snapshot);
  if (!valid.ok) return Object.freeze({ allowed: false, code: valid.code, snapshotRevision: null });
  if (!Array.isArray(frontier) || frontier.length === 0) {
    return Object.freeze({ allowed: false, code: INVALID, snapshotRevision: snapshot.revision });
  }

  const required = new Set();
  for (const dependency of frontier) {
    if (!dependency || !nonEmpty(dependency.workId) || !nonEmpty(dependency.editionId) ||
        !nonEmpty(dependency.manifestRevision) || !isChapter(dependency.throughChapter)) {
      return Object.freeze({ allowed: false, code: INVALID, snapshotRevision: snapshot.revision });
    }
    const key = [dependency.workId, dependency.editionId, dependency.manifestRevision].join('\u0000');
    if (required.has(key)) return Object.freeze({ allowed: false, code: INVALID, snapshotRevision: snapshot.revision });
    required.add(key);

    const progress = snapshot.works.find(work =>
      work.workId === dependency.workId &&
      work.editionId === dependency.editionId &&
      work.manifestRevision === dependency.manifestRevision
    );
    if (!progress || progress.completedThroughChapter < dependency.throughChapter) {
      return Object.freeze({ allowed: false, code: BLOCKED, snapshotRevision: snapshot.revision });
    }
  }

  return Object.freeze({ allowed: true, code: 'AUTHORIZED', snapshotRevision: snapshot.revision });
}

module.exports = { validateProgressSnapshot, authorizeProgress };
