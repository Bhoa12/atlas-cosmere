'use strict';

const INPUT_KEYS = ['bookId', 'editionId', 'manifestRevision', 'chapterOrdinal', 'expectedRevision'];

function isPlainRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasExactDataProperties(value, keys) {
  if (!isPlainRecord(value)) return false;
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== keys.length || ownKeys.some((key) => typeof key !== 'string' || !keys.includes(key))) return false;
  return keys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value');
  });
}

function validId(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,99}$/i.test(value);
}

function reject(code) {
  return Object.freeze({ status: 'rejected', code });
}

/**
 * Records a reader-asserted position only after resolving identity and edition
 * authority on the server. Persistence MUST implement compare-and-set atomically.
 * Rewinds are intentionally a separate command so ordinary client requests
 * cannot silently lower or rewrite a reader's spoiler boundary.
 */
async function recordReadingProgress(input, ports) {
  try {
    if (!hasExactDataProperties(input, INPUT_KEYS)) return reject('INVALID_REQUEST');
    const { bookId, editionId, manifestRevision, chapterOrdinal, expectedRevision } = input;
    if (!validId(bookId) || !validId(editionId) || !validId(manifestRevision) ||
        !Number.isSafeInteger(chapterOrdinal) || chapterOrdinal < 0 ||
        !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
      return reject('INVALID_REQUEST');
    }

    if (!ports || typeof ports.getAuthenticatedReaderId !== 'function' ||
        typeof ports.getVerifiedEdition !== 'function' ||
        typeof ports.compareAndAdvance !== 'function') return reject('AUTHORITY_UNAVAILABLE');

    const readerId = await ports.getAuthenticatedReaderId();
    if (!validId(readerId)) return reject('UNAUTHENTICATED');

    const edition = await ports.getVerifiedEdition({ bookId, editionId });
    if (!edition || edition.status !== 'verified' ||
        edition.manifestRevision !== manifestRevision ||
        !Number.isSafeInteger(edition.chapterCount) || edition.chapterCount < 1 ||
        chapterOrdinal >= edition.chapterCount) return reject('EDITION_NOT_VERIFIED');

    const result = await ports.compareAndAdvance({
      readerId,
      bookId,
      editionId,
      manifestRevision,
      chapterOrdinal,
      expectedRevision
    });

    if (!result || result.status !== 'advanced' ||
        !Number.isSafeInteger(result.revision) || result.revision <= expectedRevision) {
      return reject(result && result.status === 'conflict' ? 'PROGRESS_CONFLICT' : 'PERSISTENCE_UNCONFIRMED');
    }
    return Object.freeze({ status: 'advanced', revision: result.revision });
  } catch {
    return reject('AUTHORITY_UNAVAILABLE');
  }
}

module.exports = { recordReadingProgress };
