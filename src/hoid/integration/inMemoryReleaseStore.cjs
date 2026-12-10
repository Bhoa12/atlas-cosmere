'use strict';

/**
 * Process-local reference implementation of the atomic release port.
 * TEST/DEVELOPMENT ONLY: this is not durable or shared across processes.
 * The compare and append happen synchronously in one JS turn.
 */
function copySnapshot(value) {
  return Object.freeze({
    workId: value.workId,
    editionId: value.editionId,
    revision: value.revision,
    completedThrough: value.completedThrough
  });
}

function createInMemoryReleaseStore() {
  const progress = new Map();
  const publications = [];

  function key(workId, editionId) {
    return workId + '\u0000' + editionId;
  }

  function seedProgress(snapshot) {
    if (!snapshot || typeof snapshot.workId !== 'string' || !snapshot.workId ||
        typeof snapshot.editionId !== 'string' || !snapshot.editionId ||
        !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
        !Number.isSafeInteger(snapshot.completedThrough) || snapshot.completedThrough < 0) {
      throw new TypeError('invalid_progress_snapshot');
    }
    const id = key(snapshot.workId, snapshot.editionId);
    if (progress.has(id)) throw new Error('progress_already_seeded');
    progress.set(id, copySnapshot(snapshot));
  }

  function readProgress(workId, editionId) {
    const current = progress.get(key(workId, editionId));
    return current ? copySnapshot(current) : null;
  }

  function advanceProgress(workId, editionId, expectedRevision, completedThrough) {
    const id = key(workId, editionId);
    const current = progress.get(id);
    if (!current || current.revision !== expectedRevision ||
        !Number.isSafeInteger(completedThrough) || completedThrough < 0) return false;
    progress.set(id, copySnapshot({
      workId, editionId, revision: current.revision + 1, completedThrough
    }));
    return true;
  }

  function publishAnswerIfCurrent({ answer, receipt, expectedProgress }) {
    if (typeof answer !== 'string' || !answer.trim() || !receipt ||
        !expectedProgress) return Object.freeze({ published: false, reason: 'invalid_payload' });

    const current = progress.get(key(expectedProgress.workId, expectedProgress.editionId));
    if (!current || current.workId !== expectedProgress.workId ||
        current.editionId !== expectedProgress.editionId ||
        current.revision !== expectedProgress.revision ||
        current.completedThrough !== expectedProgress.completedThrough ||
        receipt.workId !== current.workId || receipt.editionId !== current.editionId ||
        receipt.progressRevision !== current.revision) {
      return Object.freeze({ published: false, reason: 'stale_progress' });
    }

    // No await/callback occurs between comparison and append: atomic within this process.
    const publication = Object.freeze({
      answer,
      receipt: Object.freeze({ ...receipt }),
      releasedAtRevision: current.revision
    });
    publications.push(publication);
    return Object.freeze({ published: true, publication });
  }

  function listPublications() {
    return Object.freeze(publications.slice());
  }

  return Object.freeze({
    seedProgress, readProgress, advanceProgress,
    publishAnswerIfCurrent, listPublications
  });
}

module.exports = { createInMemoryReleaseStore };
