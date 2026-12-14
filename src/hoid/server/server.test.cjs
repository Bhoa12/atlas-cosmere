'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHoidServer } = require('./server.cjs');

async function withServer(options, run) {
  const server = createHoidServer(options);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try {
    await run('http://127.0.0.1:' + address.port);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('requires trusted authentication and execution ports', () => {
  assert.throws(() => createHoidServer(), /ports are required/);
});

test('health endpoint exposes transport readiness only', async () => {
  await withServer({
    authenticate: async () => ({ readerId: 'reader-1' }),
    executeAnswer: async () => ({ status: 'published', answerId: 'a1', content: 'ok' })
  }, async base => {
    const response = await fetch(base + '/healthz');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', readiness: 'transport-only' });
  });
});

test('rejects missing authentication without executing the answer flow', async () => {
  let calls = 0;
  await withServer({
    authenticate: async () => null,
    executeAnswer: async () => { calls++; }
  }, async base => {
    const response = await fetch(base + '/v1/answers', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'Explain this' })
    });
    assert.equal(response.status, 401);
    assert.equal(calls, 0);
  });
});

test('does not trust client identity or progress fields', async () => {
  let input;
  await withServer({
    authenticate: async () => ({ readerId: 'trusted-reader' }),
    executeAnswer: async value => {
      input = value;
      return { status: 'published', answerId: 'a1', content: 'Safe' };
    }
  }, async base => {
    const response = await fetch(base + '/v1/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'k1' },
      body: JSON.stringify({
        question: 'Explain this', readerId: 'attacker',
        progress: { chapter: 999 }, provider: 'untrusted'
      })
    });
    assert.equal(response.status, 200);
    assert.equal(input.readerId, 'trusted-reader');
    assert.equal(input.question, 'Explain this');
    assert.equal(input.idempotencyKey, 'k1');
    assert.equal(Object.hasOwn(input, 'progress'), false);
    assert.equal(Object.hasOwn(input, 'provider'), false);
  });
});

test('never publishes draft or malformed orchestration results', async () => {
  await withServer({
    authenticate: async () => ({ readerId: 'reader-1' }),
    executeAnswer: async () => ({ status: 'draft', content: 'unsafe' })
  }, async base => {
    const response = await fetch(base + '/v1/answers', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'Explain this' })
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'answer_unavailable' });
  });
});

test('rejects invalid content type and malformed JSON', async () => {
  await withServer({
    authenticate: async () => ({ readerId: 'reader-1' }),
    executeAnswer: async () => ({ status: 'published', answerId: 'a1', content: 'ok' })
  }, async base => {
    const wrongType = await fetch(base + '/v1/answers', { method: 'POST', body: '{}' });
    assert.equal(wrongType.status, 415);
    const malformed = await fetch(base + '/v1/answers', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{'
    });
    assert.equal(malformed.status, 400);
  });
});

test('enforces body size and question bounds', async () => {
  await withServer({
    maxBodyBytes: 64,
    authenticate: async () => ({ readerId: 'reader-1' }),
    executeAnswer: async () => ({ status: 'published', answerId: 'a1', content: 'ok' })
  }, async base => {
    const large = await fetch(base + '/v1/answers', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'x'.repeat(100) })
    });
    assert.equal(large.status, 413);
  });
});
