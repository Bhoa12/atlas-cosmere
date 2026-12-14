'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSafeAnswerFlow } = require('./safeAnswerFlow.cjs');

function fixture(overrides = {}) {
  const calls = [];
  const adapters = {
    authenticate: async () => ({ status: 'authenticated', readerId: 'reader-real' }),
    loadAuthorizedContext: async ({ readerId, workIds }) => ({
      status: 'authorized', revision: 'r7',
      payload: { readerId, workIds, chapterCeilings: { a: 12, b: 4 } }
    }),
    retrieveEvidence: async () => ({ status: 'verified', items: [{ id: 'ev-a' }] }),
    validateDraft: async ({ context, evidence, draft }) => {
      calls.push({ validatedCeiling: context.chapterCeilings.a, evidenceId: evidence[0].id });
      return { status: draft.includes('future') ? 'rejected' : 'approved' };
    },
    readProgressRevision: async () => ({ status: 'verified', revision: 'r7' }),
    publishAtomically: async args => {
      calls.push(args);
      return { status: 'published', answerId: 'answer-1' };
    },
    ...overrides
  };
  return { flow: createSafeAnswerFlow(adapters), adapters, calls };
}
const request = { question: 'Explain this safely', workIds: ['a', 'b'], idempotencyKey: 'req-1',
  readerId: 'attacker-controlled' };

test('publishes only after every gate and never trusts caller readerId', async () => {
  const { flow, calls } = fixture();
  let providerInput;
  const result = await flow.answer(request, { generate: async input => {
    providerInput = input; return { text: 'supported answer' };
  }});
  assert.deepEqual(result, { status: 'published', answerId: 'answer-1' });
  assert.equal(providerInput.context.readerId, 'reader-real');
  assert.equal(Object.hasOwn(providerInput, 'readerId'), false);
  assert.equal(calls[0].readerId, 'reader-real');
  assert.equal(calls[0].expectedRevision, 'r7');
});

test('does not call provider when context is not fully authorized', async () => {
  const { flow } = fixture({ loadAuthorizedContext: async () => ({ status: 'denied' }) });
  let generated = false;
  const result = await flow.answer(request, { generate: async () => { generated = true; return { text: 'x' }; } });
  assert.equal(result.reason, 'context_unavailable');
  assert.equal(generated, false);
});

test('does not call provider without verified evidence', async () => {
  const { flow } = fixture({ retrieveEvidence: async () => ({ status: 'unverified', items: [] }) });
  let generated = false;
  const result = await flow.answer(request, { generate: async () => { generated = true; return { text: 'x' }; } });
  assert.equal(result.reason, 'evidence_unavailable');
  assert.equal(generated, false);
});

test('blocks future or semantically unsafe draft before publication', async () => {
  const { flow, calls } = fixture();
  const result = await flow.answer(request, { generate: async () => ({ text: 'future spoiler' }) });
  assert.equal(result.reason, 'answer_not_authorized');
  assert.equal(calls.length, 0);
});

test('discards draft if reader progress changes during generation', async () => {
  const { flow, calls } = fixture({ readProgressRevision: async () => ({ status: 'verified', revision: 'r8' }) });
  const result = await flow.answer(request, { generate: async () => ({ text: 'safe draft' }) });
  assert.equal(result.reason, 'progress_changed');
  assert.equal(calls.length, 0);
});

test('provider substitution cannot bypass the same authorization and publication gates', async () => {
  for (const provider of [
    { generate: async () => ({ text: 'safe answer' }) },
    { generate: async () => ({ text: 'safe answer' }) }
  ]) {
    const { flow } = fixture({ validateDraft: async () => ({ status: 'rejected' }) });
    const result = await flow.answer(request, provider);
    assert.equal(result.reason, 'answer_not_authorized');
  }
});

test('fails closed on ambiguous publication and returns no draft', async () => {
  const { flow } = fixture({ publishAtomically: async () => ({ status: 'unknown' }) });
  const result = await flow.answer(request, { generate: async () => ({ text: 'private draft' }) });
  assert.deepEqual(result, { status: 'abstain', reason: 'publication_uncertain' });
  assert.equal(Object.hasOwn(result, 'text'), false);
});

test('rejects malformed requests and missing provider', async () => {
  const { flow } = fixture();
  assert.equal((await flow.answer({ ...request, workIds: [] }, { generate: async () => ({ text: 'x' }) })).reason,
    'invalid_request');
  assert.equal((await flow.answer(request, {})).reason, 'invalid_request');
});

test('provider receives deeply frozen data and cannot mutate validator evidence', async () => {
  const { flow, calls } = fixture();
  const result = await flow.answer(request, { generate: async input => {
    assert.equal(Object.isFrozen(input.context.chapterCeilings), true);
    assert.throws(() => { input.context.chapterCeilings.a = 999; }, TypeError);
    assert.throws(() => { input.evidence[0].id = 'forged'; }, TypeError);
    return { text: 'safe answer' };
  }});
  assert.equal(result.status, 'published');
  assert.equal(calls[0].validatedCeiling, 12);
  assert.equal(calls[0].evidenceId, 'ev-a');
});
