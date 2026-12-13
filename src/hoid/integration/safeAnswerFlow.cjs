'use strict';

/**
 * End-to-end trust boundary for Hoid. All adapters are server-side ports.
 * Provider receives only an already-authorized context and its evidence.
 * This module deliberately does not log prompts, evidence, drafts or errors.
 */
const abstain = reason => Object.freeze({ status: 'abstain', reason });
const record = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

async function safely(fn, args, reason) {
  try { return await fn(args); } catch { return { status: 'error', reason }; }
}

function createSafeAnswerFlow(adapters) {
  const required = ['authenticate', 'loadAuthorizedContext', 'retrieveEvidence',
    'generate', 'validateDraft', 'readProgressRevision', 'publishAtomically'];
  if (!record(adapters) || required.some(key => typeof adapters[key] !== 'function')) {
    throw new TypeError('All trusted Hoid ports are required');
  }

  return Object.freeze({
    async answer(request, provider) {
      if (!record(request) || typeof request.question !== 'string' ||
          !request.question.trim() || !Array.isArray(request.workIds) ||
          request.workIds.length < 1 || request.workIds.length > 12 ||
          typeof provider?.generate !== 'function') return abstain('invalid_request');

      const identity = await safely(adapters.authenticate, { request }, 'authentication_failed');
      if (identity?.status !== 'authenticated' || typeof identity.readerId !== 'string' ||
          !identity.readerId.trim()) return abstain('authentication_failed');
      const readerId = identity.readerId;

      const context = await safely(adapters.loadAuthorizedContext,
        { readerId, workIds: [...request.workIds] }, 'context_unavailable');
      if (context?.status !== 'authorized' || typeof context.revision !== 'string' ||
          !context.revision || !record(context.payload)) return abstain('context_unavailable');

      const evidence = await safely(adapters.retrieveEvidence,
        { readerId, context: context.payload }, 'evidence_unavailable');
      if (evidence?.status !== 'verified' || !Array.isArray(evidence.items) ||
          evidence.items.length === 0) return abstain('evidence_unavailable');

      // The provider never receives caller-supplied identity or unapproved context.
      const draft = await safely(provider.generate, {
        question: request.question,
        context: context.payload,
        evidence: evidence.items
      }, 'generation_failed');
      if (typeof draft?.text !== 'string' || !draft.text.trim()) return abstain('generation_failed');

      const validation = await safely(adapters.validateDraft, {
        readerId, context: context.payload, evidence: evidence.items, draft: draft.text
      }, 'validation_unavailable');
      if (validation?.status !== 'approved') return abstain('answer_not_authorized');

      const current = await safely(adapters.readProgressRevision, { readerId }, 'progress_unavailable');
      if (current?.status !== 'verified' || current.revision !== context.revision) {
        return abstain('progress_changed');
      }

      const publication = await safely(adapters.publishAtomically, {
        readerId,
        expectedRevision: context.revision,
        idempotencyKey: request.idempotencyKey,
        answer: draft.text
      }, 'publication_uncertain');
      if (publication?.status !== 'published' || typeof publication.answerId !== 'string') {
        return abstain('publication_uncertain');
      }
      return Object.freeze({ status: 'published', answerId: publication.answerId });
    }
  });
}

module.exports = { createSafeAnswerFlow };
