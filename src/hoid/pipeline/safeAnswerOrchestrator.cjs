'use strict';

/**
 * Provider-neutral, fail-closed answer orchestration.
 * Adapters are injected; this module never opens EPUBs or calls an LLM directly.
 */

function deny(code) {
  return Object.freeze({ status: 'blocked', code, answer: null, citations: [] });
}

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validProgress(value) {
  return isRecord(value)
    && typeof value.workId === 'string' && value.workId.length > 0
    && typeof value.editionId === 'string' && value.editionId.length > 0
    && Number.isSafeInteger(value.completedThrough) && value.completedThrough >= 0
    && typeof value.revision === 'string' && value.revision.length > 0;
}

function authorizeEvidence(evidence, progress) {
  if (!isRecord(evidence) || !validProgress(progress)) return false;
  return evidence.status === 'retrievable'
    && evidence.workId === progress.workId
    && evidence.editionId === progress.editionId
    && typeof evidence.evidenceId === 'string' && evidence.evidenceId.length > 0
    && typeof evidence.locator === 'string' && evidence.locator.length > 0
    && Number.isSafeInteger(evidence.fromChapter) && evidence.fromChapter >= 0
    && Number.isSafeInteger(evidence.toChapter)
    && evidence.toChapter >= evidence.fromChapter
    && evidence.toChapter <= progress.completedThrough
    && typeof evidence.content === 'string' && evidence.content.length > 0;
}

/**
 * Dependencies:
 * - getProgress(): current authoritative progress snapshot
 * - retrieve({question, progress}): evidence candidates
 * - generate({question, progress, evidence}): {answer, citationIds}
 * - classifySpoilers({answer, evidence, progress}): {safe: true}
 *
 * The spoiler classifier must be conservative and independent of the generator.
 * Any missing, malformed, uncertain, or failing dependency blocks publication.
 */
async function answerSafely(input, deps) {
  if (!isRecord(input) || typeof input.question !== 'string' || !input.question.trim()) {
    return deny('INVALID_REQUEST');
  }
  if (!isRecord(deps)
      || typeof deps.getProgress !== 'function'
      || typeof deps.retrieve !== 'function'
      || typeof deps.generate !== 'function'
      || typeof deps.classifySpoilers !== 'function') {
    return deny('INCOMPLETE_PIPELINE');
  }

  try {
    const initial = await deps.getProgress();
    if (!validProgress(initial)) return deny('INVALID_PROGRESS');

    const candidates = await deps.retrieve({ question: input.question, progress: initial });
    if (!Array.isArray(candidates)) return deny('INVALID_RETRIEVAL');

    const evidence = candidates.filter(item => authorizeEvidence(item, initial));
    if (evidence.length === 0) return deny('NO_AUTHORIZED_EVIDENCE');

    const generated = await deps.generate({
      question: input.question,
      progress: Object.freeze({ ...initial }),
      evidence: Object.freeze(evidence.map(item => Object.freeze({ ...item })))
    });
    if (!isRecord(generated)
        || typeof generated.answer !== 'string' || !generated.answer.trim()
        || !Array.isArray(generated.citationIds)) {
      return deny('INVALID_GENERATION');
    }

    const allowedIds = new Set(evidence.map(item => item.evidenceId));
    if (generated.citationIds.length === 0
        || generated.citationIds.some(id => typeof id !== 'string' || !allowedIds.has(id))) {
      return deny('UNSUPPORTED_CITATION');
    }

    const spoilerResult = await deps.classifySpoilers({
      answer: generated.answer,
      evidence,
      progress: initial
    });
    if (!isRecord(spoilerResult) || spoilerResult.safe !== true) {
      return deny('SPOILER_REVIEW_FAILED');
    }

    const latest = await deps.getProgress();
    if (!validProgress(latest)
        || latest.revision !== initial.revision
        || latest.workId !== initial.workId
        || latest.editionId !== initial.editionId
        || latest.completedThrough !== initial.completedThrough) {
      return deny('PROGRESS_CHANGED');
    }

    return Object.freeze({
      status: 'published',
      code: 'OK',
      answer: generated.answer,
      citations: Object.freeze(generated.citationIds.slice())
    });
  } catch {
    return deny('DEPENDENCY_FAILURE');
  }
}

module.exports = { answerSafely, authorizeEvidence };
