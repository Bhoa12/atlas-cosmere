'use strict';

/**
 * Deterministic, provider-independent disclosure gate.
 * It authorizes only explicitly declared chapter dependencies. It does not
 * infer narrative relationships from prose; unknown dependencies fail closed.
 */

function reject(code, message) {
  return Object.freeze({ allowed: false, code, message });
}

function authorizeDisclosure(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return reject('INVALID_INPUT', 'Disclosure request must be an object.');
  }
  const { readerProgress, requiredProgress } = input;
  if (!readerProgress || typeof readerProgress !== 'object' || Array.isArray(readerProgress) ||
      !Array.isArray(requiredProgress)) {
    return reject('INVALID_CONTEXT', 'Reader progress and dependency list are required.');
  }

  const seen = new Set();
  const unmet = [];
  for (const requirement of requiredProgress) {
    if (!requirement || typeof requirement.workId !== 'string' || !requirement.workId.trim() ||
        !Number.isInteger(requirement.throughChapter) || requirement.throughChapter < 0) {
      return reject('INVALID_DEPENDENCY', 'Every dependency needs a workId and non-negative integer chapter.');
    }
    const key = requirement.workId;
    if (seen.has(key)) return reject('DUPLICATE_DEPENDENCY', 'Duplicate work dependency.');
    seen.add(key);

    const progress = readerProgress[key];
    if (!Number.isInteger(progress) || progress < 0) {
      unmet.push(Object.freeze({ workId: key, requiredChapter: requirement.throughChapter, readerChapter: null }));
    } else if (progress < requirement.throughChapter) {
      unmet.push(Object.freeze({ workId: key, requiredChapter: requirement.throughChapter, readerChapter: progress }));
    }
  }

  if (unmet.length) {
    return Object.freeze({
      allowed: false,
      code: 'PROGRESS_INSUFFICIENT',
      message: 'Disclosure depends on material beyond the reader progress.',
      unmet: Object.freeze(unmet)
    });
  }

  return Object.freeze({
    allowed: true,
    code: 'AUTHORIZED',
    // No source text or model output is returned by this policy decision.
    dependencyCount: requiredProgress.length
  });
}

module.exports = { authorizeDisclosure };
