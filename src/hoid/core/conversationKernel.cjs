'use strict';

const REQUIRED = ['requestId', 'question', 'readingContext'];

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(name + ' must be an object');
  }
}

function validateRequest(request) {
  assertObject(request, 'request');
  for (const key of REQUIRED) {
    if (!(key in request)) throw new TypeError('Missing ' + key);
  }
  if (typeof request.requestId !== 'string' || !request.requestId.trim()) {
    throw new TypeError('requestId must be a non-empty string');
  }
  if (typeof request.question !== 'string' || !request.question.trim()) {
    throw new TypeError('question must be a non-empty string');
  }
  assertObject(request.readingContext, 'readingContext');
  if (!Array.isArray(request.readingContext.progress)) {
    throw new TypeError('readingContext.progress must be an array');
  }
  return request;
}

/**
 * Dependency-injected vertical slice. Adapters are deliberately provider-neutral.
 * publish() must perform an atomic compare-and-publish against the progress revision.
 */
function createConversationKernel({ retrieve, generate, evaluate, publish }) {
  for (const [name, fn] of Object.entries({ retrieve, generate, evaluate, publish })) {
    if (typeof fn !== 'function') throw new TypeError(name + ' adapter is required');
  }

  return async function answer(rawRequest) {
    let request;
    try {
      request = validateRequest(rawRequest);
      const retrieved = await retrieve(Object.freeze({
        requestId: request.requestId,
        question: request.question,
        readingContext: request.readingContext
      }));
      assertObject(retrieved, 'retrieval result');
      if (!Array.isArray(retrieved.evidence) || retrieved.evidence.length === 0) {
        return { status: 'abstain', reason: 'NO_AUTHORIZED_EVIDENCE' };
      }

      const draft = await generate(Object.freeze({
        requestId: request.requestId,
        question: request.question,
        evidence: retrieved.evidence
      }));
      assertObject(draft, 'model result');
      if (typeof draft.answer !== 'string' || !draft.answer.trim()) {
        return { status: 'abstain', reason: 'INVALID_MODEL_OUTPUT' };
      }

      const verdict = await evaluate(Object.freeze({
        requestId: request.requestId,
        answer: draft.answer,
        evidence: retrieved.evidence,
        readingContext: request.readingContext
      }));
      assertObject(verdict, 'evaluation result');
      if (verdict.approved !== true) {
        return { status: 'abstain', reason: 'SAFETY_REVIEW_REJECTED' };
      }

      const result = await publish(Object.freeze({
        requestId: request.requestId,
        answer: draft.answer,
        evidence: retrieved.evidence,
        progressRevision: request.readingContext.revision
      }));
      assertObject(result, 'publication result');
      if (result.published !== true) {
        return { status: 'abstain', reason: 'PUBLICATION_NOT_CONFIRMED' };
      }
      return { status: 'published', answer: draft.answer, publicationId: result.publicationId };
    } catch (error) {
      // Fail closed; do not expose adapter internals or accidentally return a draft.
      return { status: 'abstain', reason: 'PIPELINE_FAILURE' };
    }
  };
}

module.exports = { createConversationKernel, validateRequest };
