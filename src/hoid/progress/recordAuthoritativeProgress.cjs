'use strict';

const IDENTIFIER = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;
const DIGEST = /^[a-f0-9]{64}$/;

function invalid(code) {
  return Object.freeze({ status: 'rejected', code });
}

/**
 * Records a reader-confirmed position through a storage adapter that MUST
 * implement an atomic compare-and-advance operation. Client state is only a
 * proposal; the catalog and persisted revision remain authoritative.
 */
async function recordAuthoritativeProgress(input, deps) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      !deps || typeof deps !== 'object') return invalid('INVALID_REQUEST');

  const allowed = ['workId', 'editionId', 'manifestDigest', 'ordinal', 'expectedRevision'];
  const keys = Object.keys(input);
  if (keys.some((key) => !allowed.includes(key)) || keys.some((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    return !descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value');
  })) return invalid('INVALID_REQUEST');

  const { workId, editionId, manifestDigest, ordinal, expectedRevision } = input;
  if (![workId, editionId].every((v) => typeof v === 'string' && IDENTIFIER.test(v)) ||
      typeof manifestDigest !== 'string' || !DIGEST.test(manifestDigest) ||
      !Number.isSafeInteger(ordinal) || ordinal < 0 ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    return invalid('INVALID_REQUEST');
  }

  if (typeof deps.getAuthenticatedReaderId !== 'function' ||
      !deps.catalog || typeof deps.catalog.resolveEdition !== 'function' ||
      !deps.store || typeof deps.store.compareAndAdvance !== 'function') {
    return invalid('AUTHORITY_UNAVAILABLE');
  }

  let readerId;
  try {
    readerId = await deps.getAuthenticatedReaderId();
  } catch {
    return invalid('AUTHENTICATION_UNAVAILABLE');
  }
  if (typeof readerId !== 'string' || !IDENTIFIER.test(readerId)) return invalid('UNAUTHENTICATED');

  let edition;
  try {
    edition = await deps.catalog.resolveEdition({ workId, editionId });
  } catch {
    return invalid('CATALOG_UNAVAILABLE');
  }
  if (!edition || edition.workId !== workId || edition.editionId !== editionId ||
      edition.manifestDigest !== manifestDigest ||
      !Number.isSafeInteger(edition.maxOrdinal) || ordinal > edition.maxOrdinal) {
    return invalid('EDITION_OR_POSITION_NOT_VERIFIED');
  }

  try {
    // Adapter contract: one database transaction must compare expectedRevision,
    // enforce monotonic ordinal, increment revision, and persist the tuple.
    const result = await deps.store.compareAndAdvance({
      readerId, workId, editionId, manifestDigest, ordinal, expectedRevision
    });
    if (!result || result.status === 'conflict') return invalid('PROGRESS_CONFLICT');
    if (result.status !== 'advanced' || !Number.isSafeInteger(result.revision) ||
        result.revision <= expectedRevision) return invalid('PERSISTENCE_UNCONFIRMED');
    return Object.freeze({
      status: 'recorded',
      readerId,
      workId,
      editionId,
      manifestDigest,
      ordinal,
      revision: result.revision
    });
  } catch {
    return invalid('PERSISTENCE_UNAVAILABLE');
  }
}

module.exports = { recordAuthoritativeProgress };
