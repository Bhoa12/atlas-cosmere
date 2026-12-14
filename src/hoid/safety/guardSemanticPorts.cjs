'use strict';

/**
 * Converts trusted-port failures into the exact denial values expected by
 * the semantic spoiler gate. This is a resilience boundary, not a sandbox:
 * untrusted plugins must run out-of-process.
 */
function guardSemanticPorts({ readProgress, assessClaim, verifyEvidence }) {
  if (typeof readProgress !== 'function' ||
      typeof assessClaim !== 'function' ||
      typeof verifyEvidence !== 'function') {
    throw new TypeError('MISSING_TRUST_PORT');
  }

  return Object.freeze({
    async readProgress(readerId) {
      try {
        const value = await readProgress(readerId);
        if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
        return value;
      } catch {
        return null;
      }
    },
    async assessClaim(claim) {
      try {
        const value = await assessClaim(claim);
        if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
        return value;
      } catch {
        return null;
      }
    },
    async verifyEvidence(request) {
      try {
        return (await verifyEvidence(request)) === true;
      } catch {
        return false;
      }
    }
  });
}

module.exports = { guardSemanticPorts };
