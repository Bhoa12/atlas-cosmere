'use strict';

/**
 * Build an immutable, reader-bound set of independent reading scopes.
 * A scope is keyed by work + edition; progress is never inherited across works.
 */
function buildScopeSet({ readerId, scopes }) {
  if (typeof readerId !== 'string' || !readerId.trim() || !Array.isArray(scopes) || scopes.length === 0) {
    return { status: 'invalid' };
  }

  const normalized = [];
  const keys = new Set();
  for (const scope of scopes) {
    if (!scope || scope.readerId !== readerId ||
        typeof scope.workId !== 'string' || !scope.workId.trim() ||
        typeof scope.editionId !== 'string' || !scope.editionId.trim() ||
        !Number.isSafeInteger(scope.completedUnit) || scope.completedUnit < 0 ||
        !Number.isSafeInteger(scope.revision) || scope.revision < 0 ||
        typeof scope.manifestHash !== 'string' || !scope.manifestHash.trim()) {
      return { status: 'invalid' };
    }
    const key = makeKey(scope.workId, scope.editionId);
    if (keys.has(key)) return { status: 'ambiguous' };
    keys.add(key);
    normalized.push(Object.freeze({
      readerId, workId: scope.workId, editionId: scope.editionId,
      completedUnit: scope.completedUnit, revision: scope.revision,
      manifestHash: scope.manifestHash
    }));
  }

  return Object.freeze({
    status: 'ready',
    readerId,
    scopes: Object.freeze(normalized),
    get(workId, editionId) {
      return normalized.find(s => s.workId === workId && s.editionId === editionId) || null;
    }
  });
}

/**
 * Authorize one evidence record against exactly one matching work/edition scope.
 * Evidence with absent or mismatched provenance is denied.
 */
function authorizeWorkEvidence(scopeSet, evidence) {
  if (!scopeSet || scopeSet.status !== 'ready' || !evidence || typeof evidence !== 'object') {
    return false;
  }
  const scope = scopeSet.get(evidence.workId, evidence.editionId);
  return !!scope &&
    evidence.readerId === scope.readerId &&
    evidence.manifestHash === scope.manifestHash &&
    Number.isSafeInteger(evidence.startUnit) && evidence.startUnit >= 0 &&
    Number.isSafeInteger(evidence.endUnit) &&
    evidence.endUnit >= evidence.startUnit &&
    evidence.endUnit <= scope.completedUnit &&
    typeof evidence.id === 'string' && evidence.id.trim().length > 0 &&
    evidence.verified === true;
}

function makeKey(workId, editionId) {
  return JSON.stringify([workId, editionId]);
}

module.exports = { buildScopeSet, authorizeWorkEvidence };
