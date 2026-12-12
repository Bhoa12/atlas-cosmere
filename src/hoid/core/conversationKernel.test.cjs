'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createConversationKernel } = require('./conversationKernel.cjs');

function adapters(overrides = {}) {
  const calls = [];
  return {
    calls,
    retrieve: async () => { calls.push('retrieve'); return { evidence: [{ id: 'e1' }] }; },
    generate: async () => { calls.push('generate'); return { answer: 'Respuesta sintética.' }; },
    evaluate: async () => { calls.push('evaluate'); return { approved: true }; },
    publish: async () => { calls.push('publish'); return { published: true, publicationId: 'p1' }; },
    ...overrides
  };
}

const request = {
  requestId: 'r1',
  question: 'Pregunta sintética',
  readingContext: { revision: 7, progress: [{ workId: 'work-a', editionId: 'edition-a', manifestRevision: 'manifest-a-v1', chapter: 2 }] }
};

test('publica solo tras completar las cuatro etapas', async () => {
  const a = adapters();
  const answer = createConversationKernel(a);
  assert.deepEqual(await answer(request), {
    status: 'published', answer: 'Respuesta sintética.', publicationId: 'p1'
  });
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('se abstiene cuando no hay evidencias autorizadas', async () => {
  const a = adapters({ retrieve: async () => ({ evidence: [] }) });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'NO_AUTHORIZED_EVIDENCE');
  assert.deepEqual(a.calls, []);
});

test('no genera si el recuperador falla', async () => {
  const a = adapters({ retrieve: async () => { throw new Error('private adapter detail'); } });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.status, 'abstain');
  assert.equal(result.reason, 'PIPELINE_FAILURE');
  assert.deepEqual(a.calls, []);
});

test('no publica si el evaluador rechaza', async () => {
  const a = adapters({ evaluate: async () => ({ approved: false }) });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'SAFETY_REVIEW_REJECTED');
  assert.equal(a.calls.includes('publish'), false);
});

test('no publica si el publicador no confirma atomicidad', async () => {
  const a = adapters({ publish: async () => ({ published: false }) });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'PUBLICATION_NOT_CONFIRMED');
});

test('rechaza contexto de lectura malformado antes de llamar adaptadores', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)({ ...request, readingContext: {} });
  assert.equal(result.reason, 'PIPELINE_FAILURE');
  assert.deepEqual(a.calls, []);
});

test('el resultado del modelo debe contener una respuesta no vacía', async () => {
  const a = adapters({ generate: async () => ({ answer: '  ' }) });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'INVALID_MODEL_OUTPUT');
  assert.equal(a.calls.includes('publish'), false);
});
