'use strict';

const INVALID = 'INVALID_PROGRESS_ENVELOPE';
const UNVERIFIED = 'UNVERIFIED_PROGRESS_SIGNATURE';
const CONFLICT = 'PROGRESS_REVISION_CONFLICT';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateSnapshot(snapshot, expectedReaderId) {
  if (!isRecord(snapshot) || snapshot.readerId !== expectedReaderId ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1 ||
      !Number.isFinite(Date.parse(snapshot.issuedAt)) ||
      !Array.isArray(snapshot.works) || snapshot.works.length === 0) return false;

  const seen = new Set();
  for (const work of snapshot.works) {
    if (!isRecord(work) || typeof work.workId !== 'string' || !work.workId ||
        typeof work.editionId !== 'string' || !work.editionId ||
        typeof work.manifestRevision !== 'string' || !work.manifestRevision ||
        !Number.isSafeInteger(work.completedThroughChapter) ||
        work.completedThroughChapter < 0 || seen.has(work.workId)) return false;
    seen.add(work.workId);
  }
  return true;
}

function freezeCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(freezeCopy));
  if (isRecord(value)) {
    const copy = {};
    for (const [key, item] of Object.entries(value)) copy[key] = freezeCopy(item);
    return Object.freeze(copy);
  }
  return value;
}

/**
 * Store port:
 *   get(readerId) -> envelope | null
 *   compareAndSwap(readerId, expectedRevision, nextEnvelope) -> boolean
 *
 * compareAndSwap MUST be atomic in the backing store. This module deliberately
 * does not claim that a process-local check provides distributed concurrency.
 */
function createProgressRepository({ store, verifyEnvelope }) {
  if (!store || typeof store.get !== 'function' ||
      typeof store.compareAndSwap !== 'function' ||
      typeof verifyEnvelope !== 'function') {
    throw new TypeError('store.get, store.compareAndSwap and verifyEnvelope are required');
  }

  async function read(readerId) {
    if (typeof readerId !== 'string' || !readerId) {
      return { ok: false, code: INVALID };
    }
    const envelope = await store.get(readerId);
    if (envelope == null) return { ok: true, snapshot: null };
    if (!isRecord(envelope) || !isRecord(envelope.payload) ||
        !validateSnapshot(envelope.payload, readerId)) {
      return { ok: false, code: INVALID };
    }
    if (await verifyEnvelope(envelope) !== true) {
      return { ok: false, code: UNVERIFIED };
    }
    return { ok: true, snapshot: freezeCopy(envelope.payload) };
  }

  async function write({ readerId, expectedRevision, envelope }) {
    if (typeof readerId !== 'string' || !readerId ||
        !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
        !isRecord(envelope) || !isRecord(envelope.payload) ||
        !validateSnapshot(envelope.payload, readerId)) {
      return { ok: false, code: INVALID };
    }
    const current = await read(readerId);
    if (!current.ok) return current;
    const actualRevision = current.snapshot ? current.snapshot.revision : 0;
    if (actualRevision !== expectedRevision ||
        envelope.payload.revision !== expectedRevision + 1) {
      return { ok: false, code: CONFLICT };
    }
    if (await verifyEnvelope(envelope) !== true) {
      return { ok: false, code: UNVERIFIED };
    }
    const stored = await store.compareAndSwap(readerId, expectedRevision, freezeCopy(envelope));
    if (stored !== true) return { ok: false, code: CONFLICT };
    return { ok: true, snapshot: freezeCopy(envelope.payload) };
  }

  return Object.freeze({ read, write });
}

module.exports = {
  createProgressRepository,
  PROGRESS_REPOSITORY_ERRORS: Object.freeze({ INVALID, UNVERIFIED, CONFLICT })
};
