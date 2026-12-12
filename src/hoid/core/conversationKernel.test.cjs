'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createConversationKernel } = require('./conversationKernel.cjs');

const readingContext = {
  revision: 7,
  progress: [
    { workId: 'work-a', editionId: 'ed-a', manifestRevision: 'manifest-a1', chapter: 2 },
    { workId: 'work-b', editionId: 'ed-b', manifestRevision: 'manifest-b1', chapter: 5 }
  ]
};
const safeEvidence = {
  evidenceId: 'e1', workId: 'work-a', editionId: 'ed-a',
  manifestRevision: 'manifest-a1', chapter: 2, sourceRef: 'source-a-2',
  content: 'Contenido sintético autorizado.'
};
function adapters(overrides = {}) {
  const calls = [];
  return {
    calls,
    retrieve: async () => { calls.push('retrieve'); return { evidence: [safeEvidence] }; },
    generate: async input => { calls.push('generate'); assert.deepEqual(input.evidence.map(e => e.evidenceId), ['e1']); return { answer: 'Respuesta sintética.', claims: [{ claimId: 'c1', text: 'Hecho sintético respaldado.', kind: 'fact', evidenceIds: ['e1'] }] }; },
    evaluate: async () => { calls.push('evaluate'); return { approved: true }; },
    publish: async () => { calls.push('publish'); return { published: true, publicationId: 'p1' }; },
    ...overrides
  };
}
const request = { requestId: 'r1', question: 'Pregunta sintética', readingContext };

test('publica tras autorizar evidencias antes de generar', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)(request);
  assert.deepEqual(result, { status: 'published', answer: 'Respuesta sintética.', publicationId: 'p1' });
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('evidencia de capítulo futuro nunca llega al proveedor', async () => {
  const a = adapters({
    retrieve: async () => { a.calls.push('retrieve'); return { evidence: [{ ...safeEvidence, chapter: 3 }] }; },
    generate: async () => { a.calls.push('generate'); throw new Error('must not run'); }
  });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.status, 'abstain');
  assert.deepEqual(a.calls, ['retrieve']);
});

test('un lote mixto se rechaza completo antes de generar', async () => {
  const a = adapters({
    retrieve: async () => { a.calls.push('retrieve'); return { evidence: [safeEvidence, { ...safeEvidence, evidenceId: 'e2', chapter: 6 }] }; },
    generate: async () => { a.calls.push('generate'); throw new Error('must not run'); }
  });
  await createConversationKernel(a)(request);
  assert.deepEqual(a.calls, ['retrieve']);
});

test('la evidencia debe coincidir con edición y manifiesto', async () => {
  const a = adapters({ retrieve: async () => { a.calls.push('retrieve'); return { evidence: [{ ...safeEvidence, editionId: 'wrong-edition' }] }; } });
  await createConversationKernel(a)(request);
  assert.deepEqual(a.calls, ['retrieve']);
});

test('no genera cuando no hay evidencia', async () => {
  const a = adapters({ retrieve: async () => { a.calls.push('retrieve'); return { evidence: [] }; } });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'NO_EVIDENCE');
  assert.deepEqual(a.calls, ['retrieve']);
});

test('rechaza progreso sin identidad de edición/manifiesto antes de recuperar', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)({
    ...request, readingContext: { revision: 1, progress: [{ workId: 'work-a', chapter: 2 }] }
  });
  assert.equal(result.status, 'abstain');
  assert.deepEqual(a.calls, []);
});

test('no publica si el evaluador rechaza', async () => {
  const a = adapters({ evaluate: async () => { a.calls.push('evaluate'); return { approved: false }; } });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'SAFETY_REVIEW_REJECTED');
  assert.equal(a.calls.includes('publish'), false);
});

test('no publica sin confirmación de publicación', async () => {
  const a = adapters({ publish: async () => { a.calls.push('publish'); return { published: false }; } });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'PUBLICATION_NOT_CONFIRMED');
});

test('rechaza evidencia duplicada', async () => {
  const a = adapters({ retrieve: async () => { a.calls.push('retrieve'); return { evidence: [safeEvidence, safeEvidence] }; } });
  await createConversationKernel(a)(request);
  assert.deepEqual(a.calls, ['retrieve']);
});

test('una afirmación sin referencias autorizadas no alcanza al evaluador', async () => {
  const a = adapters({
    generate: async () => { a.calls.push('generate'); return { answer: 'Afirmación no respaldada.', claims: [{ claimId: 'c1', text: 'Afirmación no respaldada.', kind: 'fact', evidenceIds: ['missing'] }] }; },
    evaluate: async () => { a.calls.push('evaluate'); return { approved: true }; }
  });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.status, 'abstain');
  assert.equal(a.calls.includes('evaluate'), false);
  assert.equal(a.calls.includes('publish'), false);
});

test('la salida del modelo sin claims estructurados se rechaza', async () => {
  const a = adapters({ generate: async () => { a.calls.push('generate'); return { answer: 'Texto sin trazabilidad.' }; } });
  const result = await createConversationKernel(a)(request);
  assert.equal(result.reason, 'INVALID_MODEL_OUTPUT');
  assert.equal(a.calls.includes('evaluate'), false);
  assert.equal(a.calls.includes('publish'), false);
});
