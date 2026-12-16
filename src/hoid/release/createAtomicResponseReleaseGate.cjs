'use strict';

const DENY = code => Object.freeze({ published: false, code });

function isPlainRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isSafeJson(value, depth = 0, seen = new Set()) {
  if (depth > 32) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || seen.has(value)) return false;
  if (!Array.isArray(value) && !isPlainRecord(value)) return false;
  seen.add(value);
  const keys = Object.keys(value);
  if (keys.some(key => key === '__proto__' || key === 'prototype' || key === 'constructor')) return false;
  const valid = keys.every(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value') &&
      isSafeJson(descriptor.value, depth + 1, seen);
  });
  seen.delete(value);
  return valid;
}

/**
 * All-or-nothing response release.
 *
 * authorizeClaim must be a deterministic, provider-neutral authorization port.
 * publisher.publishIfRevisionMatches must compare the reader revision and write
 * the complete response in one database transaction.
 */
function createAtomicResponseReleaseGate({ authorizeClaim, publisher }) {
  if (typeof authorizeClaim !== 'function') throw new TypeError('authorizeClaim port is required');
  if (!publisher || typeof publisher.publishIfRevisionMatches !== 'function') {
    throw new TypeError('atomic publisher port is required');
  }

  return async function releaseResponse(input) {
    if (!isPlainRecord(input) || !isPlainRecord(input.snapshot) ||
        typeof input.snapshot.readerId !== 'string' || !input.snapshot.readerId ||
        !Number.isSafeInteger(input.snapshot.progressRevision) || input.snapshot.progressRevision < 0 ||
        typeof input.snapshot.snapshotId !== 'string' || !input.snapshot.snapshotId ||
        !Array.isArray(input.claims) || input.claims.length === 0 ||
        !isPlainRecord(input.response) || !isSafeJson(input.response) ||
        !Array.isArray(input.evidenceDigests) || input.evidenceDigests.length === 0 ||
        !input.evidenceDigests.every(x => typeof x === 'string' && /^[a-f0-9]{64}$/i.test(x))) {
      return DENY('INVALID_RELEASE_ENVELOPE');
    }

    const claimIds = new Set();
    for (const claim of input.claims) {
      if (!isPlainRecord(claim) || typeof claim.claimId !== 'string' || !claim.claimId ||
          claimIds.has(claim.claimId) || !isSafeJson(claim)) {
        return DENY('INVALID_OR_DUPLICATE_CLAIM');
      }
      claimIds.add(claim.claimId);
      let decision;
      try {
        decision = await authorizeClaim(claim, input.snapshot);
      } catch {
        return DENY('AUTHORIZATION_UNAVAILABLE');
      }
      if (!decision || decision.allowed !== true || decision.code !== 'AUTHORIZED') {
        return DENY('CLAIM_NOT_AUTHORIZED');
      }
    }

    const command = Object.freeze({
      readerId: input.snapshot.readerId,
      expectedProgressRevision: input.snapshot.progressRevision,
      snapshotId: input.snapshot.snapshotId,
      response: JSON.parse(JSON.stringify(input.response)),
      claimIds: Object.freeze([...claimIds]),
      evidenceDigests: Object.freeze([...new Set(input.evidenceDigests.map(x => x.toLowerCase()))])
    });

    let result;
    try {
      result = await publisher.publishIfRevisionMatches(command);
    } catch {
      return DENY('ATOMIC_PUBLICATION_UNAVAILABLE');
    }
    if (!result || result.committed !== true ||
        !Number.isSafeInteger(result.currentRevision) ||
        result.currentRevision !== input.snapshot.progressRevision) {
      return DENY('PROGRESS_REVISION_CONFLICT');
    }
    return Object.freeze({
      published: true,
      code: 'PUBLISHED',
      revision: result.currentRevision
    });
  };
}

module.exports = { createAtomicResponseReleaseGate };
