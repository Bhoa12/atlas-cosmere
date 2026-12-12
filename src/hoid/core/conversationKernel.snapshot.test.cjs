'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createConversationKernel, validateRequest } = require('./conversationKernel.cjs');

const makeRequest = () => ({
  requestId: 'snapshot-test',
  question: 'Pregunta sintética',
  readingContext: { revision: 3, progress: [{ workId: 'synthetic-work', editionId: 'synthetic-edition', manifestRevision: 'synthetic-manifest-v1', chapter: 4 }] }
});

function adapters(overrides = {}) {
  const calls = [];
  return {
    calls,
    retrieve: async input => {
      calls.push('retrieve');
      assert.ok(Object.isFrozen(input));
      assert.ok(Object.isFrozen(input.readingContext.progress[0]));
      return { evidence: [{ id: 'e1', chapter: 4 }] };
    },
    generate: async input => {
      calls.push('generate');
      assert.ok(Object.isFrozen(input.evidence[0]));
      return { answer: 'Respuesta sintética.' };
    },
    evaluate: async input => {
      calls.push('evaluate');
      assert.ok(Object.isFrozen(input.readingContext));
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
      await gate;
      assert.equal(input.question, 'Pregunta sintética');
      assert.equal(input.readingContext.progress[0].chapter, 4);
      return { evidence: [{ id: 'e1' }] };
    }
  });
  const pending = createConversationKernel(a)(request);
  request.question = 'mutated';
  request.readingContext.progress[0].chapter = 999;
  release();
  const result = await pending;
  assert.equal(result.status, 'published');
});

test('detaches and freezes each adapter result before the next stage', async () => {
  const a = adapters({
    retrieve: async () => {
      const evidence = { id: 'e1', nested: { chapter: 4 } };
      return { evidence: [evidence] };
    },
    generate: async input => {
      assert.ok(Object.isFrozen(input.evidence[0].nested));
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

test('keeps the normal four-stage path provider-neutral', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)(makeRequest());
  assert.equal(result.status, 'published');
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});
