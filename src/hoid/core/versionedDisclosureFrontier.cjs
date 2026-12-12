'use strict';

/**
 * Fail-closed authorization for a complete, versioned narrative dependency
 * frontier. This module deliberately does not infer dependencies from prose.
 */
function deny(code, message) {
  return Object.freeze({ allowed: false, code, message });
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function authorizeVersionedDisclosure(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return deny('INVALID_INPUT', 'A disclosure request is required.');
  }
  const { claimId, catalogRevision, frontier, readerProgress } = input;
  if (!nonEmpty(claimId) || !nonEmpty(catalogRevision) ||
      !Array.isArray(frontier) || frontier.length === 0 ||
      !Array.isArray(readerProgress)) {
    return deny('INCOMPLETE_AUTHORIZATION_CONTEXT',
      'Claim, catalog revision, non-empty frontier and progress snapshot are required.');
  }

  const progressByWork = new Map();
  for (const item of readerProgress) {
    if (!item || !nonEmpty(item.workId) || !nonEmpty(item.editionId) ||
        !nonEmpty(item.manifestRevision) ||
        !Number.isSafeInteger(item.completedThroughChapter) ||
        item.completedThroughChapter < 0 || progressByWork.has(item.workId)) {
      return deny('INVALID_PROGRESS_SNAPSHOT',
        'Progress entries must have unique work identity, edition, manifest and chapter.');
    }
    progressByWork.set(item.workId, item);
  }

  const seen = new Set();
  const unmet = [];
  for (const dependency of frontier) {
    if (!dependency || !nonEmpty(dependency.workId) ||
        !nonEmpty(dependency.editionId) || !nonEmpty(dependency.manifestRevision) ||
        !Number.isSafeInteger(dependency.throughChapter) ||
        dependency.throughChapter < 0) {
      return deny('INVALID_FRONTIER', 'Every dependency must identify work, edition, manifest and chapter.');
    }
    if (seen.has(dependency.workId)) {
      return deny('DUPLICATE_FRONTIER_WORK', 'A work may occur only once in the normalized frontier.');
    }
    seen.add(dependency.workId);

    const progress = progressByWork.get(dependency.workId);
    if (!progress || progress.editionId !== dependency.editionId ||
        progress.manifestRevision !== dependency.manifestRevision ||
        progress.completedThroughChapter < dependency.throughChapter) {
      unmet.push(Object.freeze({
        workId: dependency.workId,
        reason: !progress ? 'PROGRESS_MISSING' :
          progress.editionId !== dependency.editionId ? 'EDITION_MISMATCH' :
          progress.manifestRevision !== dependency.manifestRevision ? 'MANIFEST_MISMATCH' :
          'CHAPTER_NOT_REACHED'
      }));
    }
  }

  if (unmet.length) {
    return Object.freeze({
      allowed: false,
      code: 'DISCLOSURE_NOT_AUTHORIZED',
      claimId,
      catalogRevision,
      unmet: Object.freeze(unmet)
    });
  }

  return Object.freeze({
    allowed: true,
    code: 'AUTHORIZED',
    claimId,
    catalogRevision,
    dependencyCount: frontier.length
  });
}

module.exports = { authorizeVersionedDisclosure };
