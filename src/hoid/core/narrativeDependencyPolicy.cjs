'use strict';

// Validates declared narrative dependencies against explicit per-work reader scopes.
// This module does not discover lore or judge semantic correctness; unknowns fail closed.

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const validText = value => typeof value === 'string' && value.trim().length > 0;

function evaluateNarrativeDependencies(input) {
  const deny = (code, details = {}) => Object.freeze({ allowed: false, code, details: Object.freeze(details) });
  if (!input || typeof input !== 'object' || Array.isArray(input)) return deny('INVALID_INPUT');
  const { claimId, dependencies, readerScopes } = input;
  if (!validText(claimId) || !Array.isArray(dependencies) || !Array.isArray(readerScopes)) return deny('INVALID_INPUT');
  if (dependencies.length === 0) return deny('DEPENDENCIES_REQUIRED');
  if (dependencies.length > 100 || readerScopes.length > 100) return deny('LIMIT_EXCEEDED');

  const scopes = new Map();
  for (const scope of readerScopes) {
    if (!scope || !validText(scope.workId) || !validText(scope.editionId) ||
        !validText(scope.manifestRevision) || !Number.isSafeInteger(scope.completedChapter) ||
        scope.completedChapter < 0 || !Number.isSafeInteger(scope.progressRevision) ||
        scope.progressRevision < 0 || scopes.has(scope.workId)) return deny('INVALID_READER_SCOPE');
    scopes.set(scope.workId, scope);
  }

  const seen = new Set();
  for (const dependency of dependencies) {
    if (!dependency || !validText(dependency.workId) || !validText(dependency.editionId) ||
        !validText(dependency.manifestRevision) || !Number.isSafeInteger(dependency.requiredThroughChapter) ||
        dependency.requiredThroughChapter < 0 || !validText(dependency.relationId) ||
        dependency.reviewStatus !== 'approved' || !validText(dependency.reviewRevision)) {
      return deny('UNREVIEWED_OR_INVALID_DEPENDENCY');
    }
    const key = dependency.relationId + ':' + dependency.workId;
    if (seen.has(key)) return deny('DUPLICATE_DEPENDENCY');
    seen.add(key);
    const scope = scopes.get(dependency.workId);
    if (!scope) return deny('WORK_NOT_AUTHORIZED', { workId: dependency.workId });
    if (scope.editionId !== dependency.editionId ||
        scope.manifestRevision !== dependency.manifestRevision) return deny('SCOPE_VERSION_MISMATCH', { workId: dependency.workId });
    if (dependency.requiredThroughChapter > scope.completedChapter) {
      return deny('FUTURE_CHAPTER_REQUIRED', { workId: dependency.workId });
    }
  }

  return Object.freeze({
    allowed: true,
    code: 'ALL_DEPENDENCIES_AUTHORIZED',
    claimId,
    dependencyCount: dependencies.length,
    progressRevisions: Object.freeze(Object.fromEntries(
      [...scopes.entries()].filter(([workId]) => dependencies.some(dep => dep.workId === workId))
        .map(([workId, scope]) => [workId, scope.progressRevision])
    ))
  });
}

module.exports = { evaluateNarrativeDependencies };
