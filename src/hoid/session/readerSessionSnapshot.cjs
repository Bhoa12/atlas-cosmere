'use strict';

const REQUIRED = ['workId', 'editionId', 'manifestRevision', 'chapterCount', 'progressRevision', 'completedOrdinal'];

function plainRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return Reflect.ownKeys(value).every((key) => {
    if (typeof key !== 'string') return false;
    const d = Object.getOwnPropertyDescriptor(value, key);
    return !!d && Object.prototype.hasOwnProperty.call(d, 'value');
  });
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.length > 0 && value.trim() === value;
}

function createReaderSessionSnapshot(input) {
  if (!plainRecord(input)) throw new TypeError('session must be a plain data record');
  for (const key of REQUIRED) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) throw new TypeError(`missing ${key}`);
  }
  if (!nonEmptyString(input.workId) || !nonEmptyString(input.editionId) ||
      !nonEmptyString(input.manifestRevision) || !nonEmptyString(input.progressRevision)) {
    throw new TypeError('invalid session identity or revision');
  }
  if (!Number.isSafeInteger(input.chapterCount) || input.chapterCount < 1 ||
      !Number.isSafeInteger(input.completedOrdinal) || input.completedOrdinal < 0 ||
      input.completedOrdinal > input.chapterCount) {
    throw new RangeError('invalid chapter boundary');
  }
  return Object.freeze({
    workId: input.workId,
    editionId: input.editionId,
    manifestRevision: input.manifestRevision,
    chapterCount: input.chapterCount,
    progressRevision: input.progressRevision,
    completedOrdinal: input.completedOrdinal
  });
}

function isSameReaderSession(snapshot, current) {
  let candidate;
  try { candidate = createReaderSessionSnapshot(current); } catch { return false; }
  return REQUIRED.every((key) => snapshot && snapshot[key] === candidate[key]);
}

function authorizeChapterEvidence(snapshot, locator) {
  if (!snapshot || !plainRecord(locator)) return false;
  const keys = ['workId', 'editionId', 'manifestRevision', 'chapterOrdinal'];
  if (!keys.every((key) => Object.prototype.hasOwnProperty.call(locator, key))) return false;
  if (locator.workId !== snapshot.workId || locator.editionId !== snapshot.editionId ||
      locator.manifestRevision !== snapshot.manifestRevision) return false;
  return Number.isSafeInteger(locator.chapterOrdinal) &&
    locator.chapterOrdinal >= 1 &&
    locator.chapterOrdinal <= snapshot.completedOrdinal;
}

module.exports = { createReaderSessionSnapshot, isSameReaderSession, authorizeChapterEvidence };
