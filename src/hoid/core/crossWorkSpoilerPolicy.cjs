'use strict';

const DENY = reason => Object.freeze({ allowed: false, reason });

function evaluateCrossWorkSpoilers(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return DENY('invalid_input');
  const { claims, readerScopes, relationReview } = input;
  if (!Array.isArray(claims) || !Array.isArray(readerScopes) || !relationReview ||
      relationReview.status !== 'approved' || relationReview.complete !== true) {
    return DENY('incomplete_review');
  }

  const scopes = new Map();
  for (const scope of readerScopes) {
    if (!scope || typeof scope.workId !== 'string' || !scope.workId ||
        typeof scope.editionId !== 'string' || !scope.editionId ||
        typeof scope.manifestVersion !== 'string' || !scope.manifestVersion ||
        !Number.isSafeInteger(scope.completedChapter) || scope.completedChapter < 0 ||
        scopes.has(scope.workId)) return DENY('invalid_or_duplicate_reader_scope');
    scopes.set(scope.workId, scope);
  }

  const claimIds = new Set();
  for (const claim of claims) {
    if (!claim || typeof claim.id !== 'string' || !claim.id ||
        claimIds.has(claim.id) || claim.status !== 'reviewed' ||
        !Array.isArray(claim.requires) || claim.requires.length === 0) {
      return DENY('unreviewed_or_untraceable_claim');
    }
    claimIds.add(claim.id);
    const requiredWorks = new Set();
    for (const requirement of claim.requires) {
      if (!requirement || typeof requirement.workId !== 'string' ||
          !Number.isSafeInteger(requirement.chapter) || requirement.chapter < 0 ||
          typeof requirement.editionId !== 'string' ||
          typeof requirement.manifestVersion !== 'string') return DENY('invalid_requirement');
      requiredWorks.add(requirement.workId);
      const scope = scopes.get(requirement.workId);
      if (!scope || scope.editionId !== requirement.editionId ||
          scope.manifestVersion !== requirement.manifestVersion ||
          requirement.chapter > scope.completedChapter) return DENY('reading_scope_exceeded');
    }
    if (requiredWorks.size > 1) {
      const relation = relationReview.relations?.[claim.id];
      if (!relation || relation.status !== 'approved' ||
          !Array.isArray(relation.requiredWorkIds) ||
          relation.requiredWorkIds.length !== requiredWorks.size ||
          relation.requiredWorkIds.some(id => !requiredWorks.has(id))) {
        return DENY('cross_work_relation_not_explicitly_approved');
      }
    }
  }

  return Object.freeze({ allowed: true, reason: 'all_claim_dependencies_within_reader_scopes' });
}

module.exports = { evaluateCrossWorkSpoilers };
