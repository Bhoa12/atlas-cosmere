'use strict';

const { snapshotJson } = require('./snapshotJson.cjs');
const abstain = reason => Object.freeze({ status: 'abstain', reason });
const record = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

async function safely(fn, args) {
  try { return await fn(args); } catch { return null; }
}

function createSafeAnswerFlow(adapters) {
  const required = ['authenticate', 'loadAuthorizedContext', 'retrieveEvidence',
    'validateDraft', 'readProgressRevision', 'publishAtomically'];
  if (!record(adapters) || required.some(key => typeof adapters[key] !== 'function')) {
    throw new TypeError('All trusted Hoid ports are required');
  }

  return Object.freeze({
    async answer(request, provider) {
      if (!record(request) || typeof request.question !== 'string' ||
          !request.question.trim() || !Array.isArray(request.workIds) ||
          request.workIds.length < 1 || request.workIds.length > 12 ||
          new Set(request.workIds).size !== request.workIds.length ||
          request.workIds.some(id => typeof id !== 'string' || !id.trim()) ||
          typeof request.idempotencyKey !== 'string' || !request.idempotencyKey.trim() ||
          typeof provider?.generate !== 'function') return abstain('invalid_request');

      const identity = await safely(adapters.authenticate, { request });
      if (identity?.status !== 'authenticated' || typeof identity.readerId !== 'string' ||
          !identity.readerId.trim()) return abstain('authentication_failed');
      const readerId = identity.readerId;

      const context = await safely(adapters.loadAuthorizedContext,
        { readerId, workIds: [...request.workIds] });
      if (context?.status !== 'authorized' || typeof context.revision !== 'string' ||
          !context.revision || !record(context.payload)) return abstain('context_unavailable');

      const evidence = await safely(adapters.retrieveEvidence,
        { readerId, context: context.payload });
      if (evidence?.status !== 'verified' || !Array.isArray(evidence.items) ||
          evidence.items.length === 0) return abstain('evidence_unavailable');

      // Provider receives a detached, deeply frozen JSON snapshot. Trusted originals
      // remain private for validation and publication, preventing mutation/TOCTOU.
      let providerInput;
      try {
        providerInput = snapshotJson({
          question: request.question,
          context: context.payload,
          evidence: evidence.items
        });
      } catch {
        return abstain('provider_input_invalid');
      }
      const draft = await safely(provider.generate, providerInput);
      if (typeof draft?.text !== 'string' || !draft.text.trim()) return abstain('generation_failed');

      const validation = await safely(adapters.validateDraft, {
        readerId, context: context.payload, evidence: evidence.items, draft: draft.text
      });
      if (validation?.status !== 'approved') return abstain('answer_not_authorized');

      const current = await safely(adapters.readProgressRevision, { readerId });
      if (current?.status !== 'verified' || current.revision !== context.revision) {
        return abstain('progress_changed');
      }

      const publication = await safely(adapters.publishAtomically, {
        readerId,
        expectedRevision: context.revision,
        idempotencyKey: request.idempotencyKey,
        answer: draft.text
      });
      if (publication?.status !== 'published' || typeof publication.answerId !== 'string' ||
          !publication.answerId) return abstain('publication_uncertain');
      return Object.freeze({ status: 'published', answerId: publication.answerId });
    }
  });
}

module.exports = { createSafeAnswerFlow };
