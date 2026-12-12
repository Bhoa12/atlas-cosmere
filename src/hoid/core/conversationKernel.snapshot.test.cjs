'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createConversationKernel, validateRequest } = require('./conversationKernel.cjs');

const makeRequest = () => ({
  requestId: 'snapshot-test',
  question: 'Pregunta sintética',
  readingContext: {
    revision: 3,
    progress: [{
      workId: 'synthetic-work',
      editionId: 'synthetic-edition',
      manifestRevision: 'synthetic-manifest-v1',
      chapter: 4
    }]
  }
});

const evidence = () => ({
  evidenceId: 'e1',
  workId: 'synthetic-work',
  editionId: 'synthetic-edition',
  manifestRevision: 'synthetic-manifest-v1',
  chapter: 4,
  sourceRef: 'synthetic-source-chapter-4',
  content: 'Contenido sintético autorizado.'
});

function adapters(overrides = {}) {
  const calls = [];
  return {
    calls,
    retrieve: async input => {
      calls.push('retrieve');
      assert.ok(Object.isFrozen(input));
      assert.ok(Object.isFrozen(input.readingContext.progress[0]));
      return { evidence: [evidence()] };
    },
    generate: async input => {
      calls.push('generate');
      assert.ok(Object.isFrozen(input.evidence[0]));
      assert.deepEqual(input.evidence.map(item => item.evidenceId), ['e1']);
      return { answer: 'Respuesta sintética.' };
    },
    evaluate: async input => {
      calls.push('evaluate');
      assert.ok(Object.isFrozen(input.readingContext));
      assert.ok(Object.isFrozen(input.authorizationReceipt));
      return { approved: true };
    },
    publish: async input => {
      calls.push('publish');
      assert.equal(input.progressRevision, 3);
      return { published: true, publicationId: 'pub-1' };
    },
    ...overrides
  };
}

test('rejects a proxy before invoking its traps or adapters', async () => {
  let traps = 0;
  const hostile = new Proxy({}, {
    get() { traps += 1; throw new Error('trap'); },
    ownKeys() { traps += 1; throw new Error('trap'); },
    getPrototypeOf() { traps += 1; throw new Error('trap'); }
  });
  const a = adapters();
  const result = await createConversationKernel(a)(hostile);
  assert.equal(result.reason, 'PIPELINE_FAILURE');
  assert.equal(traps, 0);
  assert.deepEqual(a.calls, []);
});

test('rejects accessors without invoking getters', () => {
  let reads = 0;
  const hostile = makeRequest();
  Object.defineProperty(hostile, 'question', {
    enumerable: true,
    get() { reads += 1; return 'leak'; }
  });
  assert.throws(() => validateRequest(hostile));
  assert.equal(reads, 0);
});

test('snapshots caller input before the first asynchronous adapter', async () => {
  const request = makeRequest();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const a = adapters({
    retrieve: async input => {
      calls.push('retrieve');
      await gate;
      assert.equal(input.question, 'Pregunta sintética');
      assert.equal(input.readingContext.progress[0].chapter, 4);
      return { evidence: [evidence()] };
    }
  });
  const calls = a.calls;
  const pending = createConversationKernel(a)(request);
  request.question = 'mutated';
  request.readingContext.progress[0].chapter = 999;
  release();
  const result = await pending;
  assert.equal(result.status, 'published');
  assert.deepEqual(calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('detaches and freezes each authorized adapter result before the next stage', async () => {
  const raw = evidence();
  raw.metadata = { unexpected: true };
  const a = adapters({
    retrieve: async () => ({ evidence: [evidence()] }),
    generate: async input => {
      assert.ok(Object.isFrozen(input.evidence[0]));
      assert.ok(Object.isFrozen(input.authorizationReceipt.evidenceIds));
      return { answer: 'Respuesta sintética.' };
    }
  });
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.status, 'published');
});

test('rejects an invalid or unconfirmed publication receipt', async () => {
  const a = adapters({ publish: async () => ({ published: true }) });
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.reason, 'PUBLICATION_NOT_CONFIRMED');
});

test('keeps the normal provider-neutral path and passes only authorized evidence', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.status, 'published');
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('never invokes generation when retrieval returns a future chapter', async () => {
  const a = adapters({
    retrieve: async () => ({ evidence: [{ ...evidence(), chapter: 5 }] })
  });
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.status, 'abstain');
  assert.deepEqual(a.calls, ['retrieve']);
});

test('never invokes generation for a mixed authorized and unauthorized batch', async () => {
  const a = adapters({
    retrieve: async () => ({ evidence: [evidence(), { ...evidence(), evidenceId: 'e2', chapter: 5 }] })
  });
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.status, 'abstain');
  assert.deepEqual(a.calls, ['retrieve']);
});
