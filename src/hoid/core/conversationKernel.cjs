'use strict';

const { snapshotJson } = require('./snapshotJson.cjs');
const { authorizeEvidenceBatch } = require('./authorizedEvidenceBoundary.cjs');
const { validateClaimEvidence } = require('./claimEvidenceBoundary.cjs');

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
  if (typeof request.requestId !== 'string' || !request.requestId.trim()) throw new TypeError('Invalid requestId');
  if (typeof request.question !== 'string' || !request.question.trim()) throw new TypeError('Invalid question');
  assertObject(request.readingContext, 'readingContext');
  if (!Array.isArray(request.readingContext.progress) || request.readingContext.progress.length === 0) {
    throw new TypeError('readingContext.progress must be non-empty');
  }
  if (!Number.isSafeInteger(request.readingContext.revision) || request.readingContext.revision < 0 ||
      request.readingContext.progress.length > 32) throw new TypeError('Invalid readingContext revision');
  const seenWorks = new Set();
  for (const entry of request.readingContext.progress) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        Object.keys(entry).sort().join(',') !== 'chapter,editionId,manifestRevision,workId' ||
        typeof entry.workId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/.test(entry.workId) ||
        typeof entry.editionId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/.test(entry.editionId) ||
        typeof entry.manifestRevision !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/.test(entry.manifestRevision) ||
        !Number.isSafeInteger(entry.chapter) || entry.chapter < 0 || seenWorks.has(entry.workId)) {
      throw new TypeError('Invalid readingContext progress entry');
    }
    seenWorks.add(entry.workId);
  }
  return request;
}

/**
 * Provider-neutral orchestration. Retrieval output is never sent to generation
 * until every evidence item passes the independent chapter-scope boundary.
 * The publisher must atomically compare the authoritative progress revision.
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
        return { status: 'abstain', reason: 'NO_EVIDENCE' };
      }

      const authorized = authorizeEvidenceBatch(request.readingContext, retrieved.evidence);
      const generationInput = snapshotJson({
        requestId: request.requestId,
        question: request.question,
        evidence: authorized.evidence,
        authorizationReceipt: authorized.receipt
      });
      const draft = snapshotJson(await generate(generationInput));
      assertObject(draft, 'model result');
      if (typeof draft.answer !== 'string' || !draft.answer.trim() || !Array.isArray(draft.claims)) {
        return { status: 'abstain', reason: 'INVALID_MODEL_OUTPUT' };
      }

      const claimValidation = validateClaimEvidence({
        claims: draft.claims,
        authorizedEvidence: authorized.evidence,
        authorizationReceipt: authorized.receipt
      });
      const evaluationInput = snapshotJson({
        requestId: request.requestId,
        answer: draft.answer,
        claims: claimValidation.claims,
        evidence: authorized.evidence,
        authorizationReceipt: authorized.receipt,
        readingContext: request.readingContext
      });
      const verdict = snapshotJson(await evaluate(evaluationInput));
      assertObject(verdict, 'evaluation result');
      if (verdict.approved !== true) return { status: 'abstain', reason: 'SAFETY_REVIEW_REJECTED' };

      const publicationInput = snapshotJson({
        requestId: request.requestId,
        answer: draft.answer,
        claims: claimValidation.claims,
        evidence: authorized.evidence,
        authorizationReceipt: authorized.receipt,
        progressRevision: request.readingContext.revision,
        readingContext: request.readingContext
      });
      const result = snapshotJson(await publish(publicationInput));
      assertObject(result, 'publication result');
      if (result.published !== true || typeof result.publicationId !== 'string' || !result.publicationId.trim()) {
        return { status: 'abstain', reason: 'PUBLICATION_NOT_CONFIRMED' };
      }
      return Object.freeze({ status: 'published', answer: draft.answer, publicationId: result.publicationId });
    } catch {
      return { status: 'abstain', reason: 'PIPELINE_FAILURE' };
    }
  };
}

module.exports = { createConversationKernel, validateRequest };
