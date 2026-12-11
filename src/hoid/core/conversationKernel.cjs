'use strict';

const { snapshotJson } = require('./snapshotJson.cjs');

const REQUIRED = ['requestId', 'question', 'readingContext'];

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(name + ' must be an object');
  }
}

function validateRequest(rawRequest) {
  const request = snapshotJson(rawRequest);
  assertObject(request, 'request');
  for (const key of REQUIRED) {
    if (!Object.hasOwn(request, key)) throw new TypeError('Missing ' + key);
  }
  if (typeof request.requestId !== 'string' || !request.requestId.trim()) {
    throw new TypeError('requestId must be a non-empty string');
  }
  if (typeof request.question !== 'string' || !request.question.trim()) {
    throw new TypeError('question must be a non-empty string');
  }
  assertObject(request.readingContext, 'readingContext');
  if (!Array.isArray(request.readingContext.progress) || request.readingContext.progress.length === 0) {
    throw new TypeError('readingContext.progress must be a non-empty array');
  }
  if (!Number.isSafeInteger(request.readingContext.revision) || request.readingContext.revision < 0) {
    throw new TypeError('readingContext.revision must be a non-negative safe integer');
  }
  return request;
}

/**
 * Provider-neutral orchestration. Every adapter receives a bounded detached
 * snapshot. The publisher must atomically compare the supplied progress revision
 * with authoritative state and commit the answer in the same transaction.
 */
function createConversationKernel({ retrieve, generate, evaluate, publish }) {
  for (const [name, fn] of Object.entries({ retrieve, generate, evaluate, publish })) {
    if (typeof fn !== 'function') throw new TypeError(name + ' adapter is required');
  }

  return async function answer(rawRequest) {
    try {
      const request = validateRequest(rawRequest);
      const retrievalInput = snapshotJson({
        requestId: request.requestId,
        question: request.question,
        readingContext: request.readingContext
      });
      const retrieved = snapshotJson(await retrieve(retrievalInput));
      assertObject(retrieved, 'retrieval result');
      if (!Array.isArray(retrieved.evidence) || retrieved.evidence.length === 0) {
        return { status: 'abstain', reason: 'NO_AUTHORIZED_EVIDENCE' };
      }

      const generationInput = snapshotJson({
        requestId: request.requestId,
        question: request.question,
        evidence: retrieved.evidence
      });
      const draft = snapshotJson(await generate(generationInput));
      assertObject(draft, 'model result');
      if (typeof draft.answer !== 'string' || !draft.answer.trim()) {
        return { status: 'abstain', reason: 'INVALID_MODEL_OUTPUT' };
      }

      const evaluationInput = snapshotJson({
        requestId: request.requestId,
        answer: draft.answer,
        evidence: retrieved.evidence,
        readingContext: request.readingContext
      });
      const verdict = snapshotJson(await evaluate(evaluationInput));
      assertObject(verdict, 'evaluation result');
      if (verdict.approved !== true) {
        return { status: 'abstain', reason: 'SAFETY_REVIEW_REJECTED' };
      }

      const publicationInput = snapshotJson({
        requestId: request.requestId,
        answer: draft.answer,
        evidence: retrieved.evidence,
        progressRevision: request.readingContext.revision,
        readingContext: request.readingContext
      });
      const result = snapshotJson(await publish(publicationInput));
      assertObject(result, 'publication result');
      if (result.published !== true || typeof result.publicationId !== 'string' ||
          !result.publicationId.trim()) {
        return { status: 'abstain', reason: 'PUBLICATION_NOT_CONFIRMED' };
      }
      return Object.freeze({
        status: 'published',
        answer: draft.answer,
        publicationId: result.publicationId
      });
    } catch {
      return { status: 'abstain', reason: 'PIPELINE_FAILURE' };
    }
  };
}

module.exports = { createConversationKernel, validateRequest };
