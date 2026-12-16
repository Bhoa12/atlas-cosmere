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
  if (Array.isArray(value) && keys.length !== value.length) return false;
  const valid = keys.every(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value') &&
      isSafeJson(descriptor.value, depth + 1, seen);
  });
  seen.delete(value);
  return valid;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const key of Object.keys(value)) deepFreeze(value[key]);
    Object.freeze(value);
  }
  return value;
}

/**
 * All-or-nothing response release.
 * Authorization receives detached immutable snapshots. The publisher must
 * compare the progress revision and persist the entire command transactionally.
 */
function createAtomicResponseReleaseGate({ authorizeClaim, publisher }) {
  if (typeof authorizeClaim !== 'function') throw new TypeError('authorizeClaim port is required');
  if (!publisher || typeof publisher.publishIfRevisionMatches !== 'function') {
    throw new TypeError('atomic publisher port is required');
  }

  return async function releaseResponse(input) {
    // Validate descriptors before reading properties: accessors must never execute.
    if (!isPlainRecord(input) || !isSafeJson(input)) return DENY('INVALID_RELEASE_ENVELOPE');
    const safeInput = JSON.parse(JSON.stringify(input));
    if (!isPlainRecord(safeInput.snapshot) ||
        typeof safeInput.snapshot.readerId !== 'string' || !safeInput.snapshot.readerId ||
        !Number.isSafeInteger(safeInput.snapshot.progressRevision) || safeInput.snapshot.progressRevision < 0 ||
        typeof safeInput.snapshot.snapshotId !== 'string' || !safeInput.snapshot.snapshotId ||
        !Array.isArray(safeInput.claims) || safeInput.claims.length === 0 ||
        !isPlainRecord(safeInput.response) ||
        !Array.isArray(safeInput.evidenceDigests) || safeInput.evidenceDigests.length === 0 ||
        !safeInput.evidenceDigests.every(x => typeof x === 'string' && /^[a-f0-9]{64}$/i.test(x))) {
      return DENY('INVALID_RELEASE_ENVELOPE');
    }

    const trustedSnapshot = deepFreeze(safeInput.snapshot);
    const claimIds = new Set();
    for (const claim of safeInput.claims) {
      if (!isPlainRecord(claim) || typeof claim.claimId !== 'string' || !claim.claimId ||
          claimIds.has(claim.claimId)) {
        return DENY('INVALID_OR_DUPLICATE_CLAIM');
      }
      claimIds.add(claim.claimId);
      let decision;
      try {
        decision = await authorizeClaim(deepFreeze(claim), trustedSnapshot);
      } catch {
        return DENY('AUTHORIZATION_UNAVAILABLE');
      }
      if (!decision || decision.allowed !== true || decision.code !== 'AUTHORIZED') {
        return DENY('CLAIM_NOT_AUTHORIZED');
      }
    }

    const command = deepFreeze({
      readerId: trustedSnapshot.readerId,
      expectedProgressRevision: trustedSnapshot.progressRevision,
      snapshotId: trustedSnapshot.snapshotId,
      response: safeInput.response,
      claimIds: [...claimIds],
      evidenceDigests: [...new Set(safeInput.evidenceDigests.map(x => x.toLowerCase()))]
    });

    let result;
    try {
      result = await publisher.publishIfRevisionMatches(command);
    } catch {
      return DENY('ATOMIC_PUBLICATION_UNAVAILABLE');
    }
    if (!result || result.committed !== true ||
        !Number.isSafeInteger(result.currentRevision) ||
        result.currentRevision !== trustedSnapshot.progressRevision) {
      return DENY('PROGRESS_REVISION_CONFLICT');
    }
    return Object.freeze({ published: true, code: 'PUBLISHED', revision: result.currentRevision });
  };
}

module.exports = { createAtomicResponseReleaseGate };
