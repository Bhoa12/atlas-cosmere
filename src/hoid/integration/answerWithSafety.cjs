'use strict';

/**
 * Provider-neutral reference vertical slice.
 * Adapters are injected; publication is delegated to an atomic CAS port.
 */
const REQUIRED = ['readProgress', 'retrieveEvidence', 'authorizeEvidence',
  'generateAnswer', 'reviewAnswer', 'publishAnswerIfCurrent'];

function blocked(stage, reason) {
  return Object.freeze({ status: 'blocked', stage, reason });
}

function validSnapshot(value) {
  return value && typeof value === 'object' &&
    typeof value.workId === 'string' && value.workId.length > 0 &&
    typeof value.editionId === 'string' && value.editionId.length > 0 &&
    Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    Number.isSafeInteger(value.completedThrough) && value.completedThrough >= 0;
}

async function answerWithSafety(input, adapters) {
  if (!input || typeof input.query !== 'string' || !input.query.trim() ||
      typeof input.workId !== 'string' || !input.workId ||
      typeof input.editionId !== 'string' || !input.editionId) {
    return blocked('request', 'invalid_request');
  }
  if (!adapters || REQUIRED.some(name => typeof adapters[name] !== 'function')) {
    return blocked('configuration', 'missing_adapter');
  }

  let initial;
  try { initial = await adapters.readProgress(input.workId, input.editionId); }
  catch (_) { return blocked('progress', 'progress_unavailable'); }
  if (!validSnapshot(initial) || initial.workId !== input.workId ||
      initial.editionId !== input.editionId) {
    return blocked('progress', 'invalid_progress_snapshot');
  }

  let retrieved;
  try {
    retrieved = await adapters.retrieveEvidence({
      query: input.query, workId: initial.workId, editionId: initial.editionId,
      completedThrough: initial.completedThrough, progressRevision: initial.revision
    });
  } catch (_) { return blocked('retrieval', 'retrieval_failed'); }
  if (!Array.isArray(retrieved) || retrieved.length === 0) {
    return blocked('retrieval', 'no_evidence');
  }

  let authorized;
  try { authorized = await adapters.authorizeEvidence(retrieved, initial); }
  catch (_) { return blocked('authorization', 'authorization_failed'); }
  if (!Array.isArray(authorized) || authorized.length === 0 ||
      authorized.some(item => !retrieved.includes(item))) {
    return blocked('authorization', 'invalid_authorized_evidence');
  }

  let generated;
  try {
    generated = await adapters.generateAnswer({
      query: input.query, workId: initial.workId, editionId: initial.editionId,
      progressRevision: initial.revision, evidence: authorized
    });
  } catch (_) { return blocked('generation', 'generation_failed'); }
  if (!generated || typeof generated.answer !== 'string' ||
      !generated.answer.trim() || !Array.isArray(generated.claims)) {
    return blocked('generation', 'invalid_generation');
  }

  let assessment;
  try {
    assessment = await adapters.reviewAnswer({
      answer: generated.answer, claims: generated.claims,
      evidence: authorized, progress: initial
    });
  } catch (_) { return blocked('review', 'review_failed'); }
  if (!assessment || assessment.allow !== true ||
      assessment.complete !== true || assessment.spoilerFree !== true ||
      assessment.claimsSupported !== true) {
    return blocked('review', 'review_not_explicitly_approved');
  }

  let latest;
  try { latest = await adapters.readProgress(input.workId, input.editionId); }
  catch (_) { return blocked('revalidation', 'progress_unavailable'); }
  if (!validSnapshot(latest) || latest.revision !== initial.revision ||
      latest.workId !== initial.workId || latest.editionId !== initial.editionId ||
      latest.completedThrough !== initial.completedThrough) {
    return blocked('revalidation', 'progress_changed');
  }

  const receipt = Object.freeze({
    workId: initial.workId, editionId: initial.editionId,
    progressRevision: initial.revision, evidenceCount: authorized.length,
    review: 'approved'
  });

  // This port MUST atomically compare the current persisted revision and release
  // the answer in one transaction. A preceding read cannot close the race.
  try {
    const publication = adapters.publishAnswerIfCurrent({
      answer: generated.answer,
      receipt,
      expectedProgress: Object.freeze({ ...initial })
    });
    if (publication && typeof publication.then === 'function') {
      return blocked('publication', 'async_publisher_not_supported');
    }
    if (!publication || publication.published !== true) {
      return blocked('publication', 'publication_not_confirmed');
    }
  } catch (_) { return blocked('publication', 'publication_failed'); }

  return Object.freeze({ status: 'published', answer: generated.answer, receipt });
}

module.exports = { answerWithSafety };
