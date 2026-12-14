'use strict';

const { authorizeWorkEvidence } = require('./multiWorkScope.cjs');

/**
 * Authorize one complete cross-work evidence batch.
 * Every requested work/edition must be represented, and every returned item
 * must belong to exactly one requested scope and pass the single-item gate.
 */
function authorizeEvidenceBatch({ scopeSet, requiredScopes, evidence }) {
  if (!scopeSet || scopeSet.status !== 'ready' || typeof scopeSet.get !== 'function' ||
      !Array.isArray(requiredScopes) || requiredScopes.length < 2 ||
      !Array.isArray(evidence) || evidence.length === 0) return { status: 'denied' };

  const required = new Map();
  for (const item of requiredScopes) {
    if (!item || typeof item.workId !== 'string' || !item.workId.trim() ||
        typeof item.editionId !== 'string' || !item.editionId.trim()) return { status: 'denied' };
    const key = scopeKey(item.workId, item.editionId);
    if (required.has(key) || !scopeSet.get(item.workId, item.editionId)) return { status: 'denied' };
    required.set(key, scopeSet.get(item.workId, item.editionId));
  }

  const ids = new Set();
  const covered = new Set();
  const authorized = [];
  for (const item of evidence) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id) ||
        !authorizeWorkEvidence(scopeSet, item)) return { status: 'denied' };
    const key = scopeKey(item.workId, item.editionId);
    if (!required.has(key)) return { status: 'denied' };
    ids.add(item.id);
    covered.add(key);
    authorized.push(Object.freeze({
      evidenceId: item.id,
      workId: item.workId,
      editionId: item.editionId
    }));
  }

  // A cross-work request is all-or-nothing: no silently missing work scope.
  if (covered.size !== required.size || [...required.keys()].some(key => !covered.has(key))) {
    return { status: 'denied' };
  }

  const scopeReceipts = [...required.values()].map(scope => Object.freeze({
    readerId: scope.readerId,
    workId: scope.workId,
    editionId: scope.editionId,
    completedUnit: scope.completedUnit,
    revision: scope.revision,
    manifestHash: scope.manifestHash
  }));

  return Object.freeze({
    status: 'authorized',
    readerId: scopeSet.readerId,
    evidence: Object.freeze(authorized),
    evidenceIds: Object.freeze([...ids]),
    scopes: Object.freeze(scopeReceipts)
  });
}

function scopeKey(workId, editionId) {
  return JSON.stringify([workId, editionId]);
}

module.exports = { authorizeEvidenceBatch };
