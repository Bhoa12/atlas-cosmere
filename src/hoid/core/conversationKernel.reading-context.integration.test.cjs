'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createConversationKernel } = require('./conversationKernel.cjs');

function context() {
  return {
    revision: 12,
    progress: [
      { workId: 'synthetic-work-a', editionId: 'edition-a', manifestRevision: 'manifest-a-v1', chapter: 8 },
      { workId: 'synthetic-work-b', editionId: 'edition-b', manifestRevision: 'manifest-b-v3', chapter: 2 }
    ]
  };
}

function adapters(overrides = {}) {
  const calls = [];
  return {
    calls,
    retrieve: async input => {
      calls.push('retrieve');
      assert.deepEqual(input.readingContext.progress.map(x => [x.workId, x.editionId, x.manifestRevision, x.chapter]), [
        ['synthetic-work-a', 'edition-a', 'manifest-a-v1', 8],
        ['synthetic-work-b', 'edition-b', 'manifest-b-v3', 2]
      ]);
      return { evidence: [{ id: 'synthetic-evidence-a' }, { id: 'synthetic-evidence-b' }] };
    },
    generate: async input => {
      calls.push('generate');
      assert.equal(input.evidence.length, 2);
      return { answer: 'Respuesta de integración sintética.' };
    },
    evaluate: async input => {
      calls.push('evaluate');
      assert.deepEqual(input.readingContext.progress.map(x => x.chapter), [8, 2]);
      return { approved: true };
    },
    publish: async input => {
      calls.push('publish');
      assert.equal(input.progressRevision, 12);
      assert.deepEqual(input.readingContext.progress.map(x => x.workId), ['synthetic-work-a', 'synthetic-work-b']);
      return { published: true, publicationId: 'synthetic-publication-1' };
    },
    ...overrides
  };
}

test('preserves independent work, edition, manifest and chapter scopes through all kernel stages', async () => {
  const a = adapters();
  const result = await createConversationKernel(a)({
    requestId: 'synthetic-multi-work',
    question: 'Compare two synthetic works without expanding either scope',
    readingContext: context()
  });
  assert.equal(result.status, 'published');
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('detaches multi-work progress before asynchronous retrieval can observe caller mutations', async () => {
  const original = context();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const a = adapters({
    retrieve: async input => {
      await gate;
      assert.deepEqual(input.readingContext.progress.map(x => x.chapter), [8, 2]);
      return { evidence: [{ id: 'synthetic-evidence' }] };
    }
  });
  const pending = createConversationKernel(a)({
    requestId: 'synthetic-mutation-race',
    question: 'Synthetic question',
    readingContext: original
  });
  original.progress[0].chapter = 999;
  original.progress[1].manifestRevision = 'forged-manifest';
  original.progress.reverse();
  original.revision = 13;
  release();
  const result = await pending;
  assert.equal(result.status, 'published');
  assert.deepEqual(a.calls, ['retrieve', 'generate', 'evaluate', 'publish']);
});

test('rejects duplicate work scopes before any adapter is invoked', async () => {
  const a = adapters();
  const duplicate = context();
  duplicate.progress.push({ ...duplicate.progress[0], chapter: 99 });
  const result = await createConversationKernel(a)({
    requestId: 'synthetic-duplicate-work',
    question: 'Synthetic question',
    readingContext: duplicate
  });
  assert.equal(result.status, 'abstain');
  assert.equal(result.reason, 'PIPELINE_FAILURE');
  assert.deepEqual(a.calls, []);
});

test('abstains when one work has an incomplete edition or manifest identity', async () => {
  const a = adapters();
  const incomplete = context();
  delete incomplete.progress[1].manifestRevision;
  const result = await createConversationKernel(a)({
    requestId: 'synthetic-incomplete-scope',
    question: 'Synthetic question',
    readingContext: incomplete
  });
  assert.equal(result.status, 'abstain');
  assert.deepEqual(a.calls, []);
});
