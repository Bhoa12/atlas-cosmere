'use strict';

const REQUIRED_PROGRESS_KEYS = ['workId', 'editionId', 'manifestRevision', 'chapter'];

function nonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > 256) {
    throw new TypeError(name + ' must be a non-empty string of at most 256 characters');
  }
}

function validateReadingContext(context) {
  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    throw new TypeError('readingContext must be an object');
  }
  if (!Number.isSafeInteger(context.revision) || context.revision < 0) {
    throw new TypeError('readingContext.revision must be a non-negative safe integer');
  }
  if (!Array.isArray(context.progress) || context.progress.length === 0) {
    throw new TypeError('readingContext.progress must be a non-empty array');
  }

  const seenWorks = new Set();
  for (let index = 0; index < context.progress.length; index += 1) {
    const entry = context.progress[index];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new TypeError('progress[' + index + '] must be an object');
    }
    const keys = Object.keys(entry).sort();
    const expected = [...REQUIRED_PROGRESS_KEYS].sort();
    if (keys.length !== expected.length || keys.some((key, i) => key !== expected[i])) {
      throw new TypeError('progress[' + index + '] has an invalid shape');
    }
    nonEmptyString(entry.workId, 'workId');
    nonEmptyString(entry.editionId, 'editionId');
    nonEmptyString(entry.manifestRevision, 'manifestRevision');
    if (!Number.isSafeInteger(entry.chapter) || entry.chapter < 0) {
      throw new TypeError('chapter must be a non-negative safe integer');
    }
    if (seenWorks.has(entry.workId)) {
      throw new TypeError('A work may appear only once in reading progress');
    }
    seenWorks.add(entry.workId);
  }
  return context;
}

module.exports = { validateReadingContext };
