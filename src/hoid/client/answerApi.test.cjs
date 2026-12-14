'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHoidApiClient } = require('./answerApi.cjs');

const published = {
  status: 'published',
  answerId: 'answer-1',
  content: 'Respuesta autorizada.',
  citations: [{ evidenceId: 'evidence-1' }]
};

test('requires HTTPS and injected authentication/fetch ports', () => {
  assert.throws(() => createHoidApiClient({ baseUrl: 'http://api.example' }), /HTTPS/);
  assert.throws(() => createHoidApiClient({ baseUrl: 'https://api.example' }), /required/);
});

test('sends only question and requestId; identity and progress stay server-side', async () => {
  let request;
  const client = createHoidApiClient({
    baseUrl: 'https://hoid.example/',
    getAccessToken: async () => 'session-token',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => published };
    }
  });

  const result = await client.ask({ question: 'Explica esta escena', requestId: 'req-1' });
  assert.equal(request.url, 'https://hoid.example/v1/answers');
  assert.equal(request.options.headers.Authorization, 'Bearer session-token');
  assert.deepEqual(JSON.parse(request.options.body), {
    question: 'Explica esta escena',
    requestId: 'req-1'
  });
  assert.equal(request.options.cache, 'no-store');
  assert.equal(result.content, published.content);
});

test('does not call the service without a session token', async () => {
  let called = false;
  const client = createHoidApiClient({
    baseUrl: 'https://hoid.example',
    getAccessToken: async () => null,
    fetchImpl: async () => { called = true; }
  });
  await assert.rejects(client.ask({ question: 'Pregunta', requestId: 'req-2' }), /Authentication required/);
  assert.equal(called, false);
});

test('rejects malformed or non-published envelopes', async () => {
  const client = createHoidApiClient({
    baseUrl: 'https://hoid.example',
    getAccessToken: async () => 'token',
    fetchImpl: async () => ({ ok: true, json: async () => ({ status: 'draft' }) })
  });
  await assert.rejects(client.ask({ question: 'Pregunta', requestId: 'req-3' }), /invalid publication envelope/);
});

test('rejects invalid questions and request identifiers', async () => {
  const client = createHoidApiClient({
    baseUrl: 'https://hoid.example',
    getAccessToken: async () => 'token',
    fetchImpl: async () => ({ ok: true, json: async () => published })
  });
  await assert.rejects(client.ask({ question: ' ', requestId: 'req-4' }), /question/);
  await assert.rejects(client.ask({ question: 'Pregunta', requestId: 'bad id' }), /requestId/);
});

test('does not leak upstream response details', async () => {
  const client = createHoidApiClient({
    baseUrl: 'https://hoid.example',
    getAccessToken: async () => 'token',
    fetchImpl: async () => ({ ok: false, status: 500, text: async () => 'secret stack trace' })
  });
  await assert.rejects(
    client.ask({ question: 'Pregunta', requestId: 'req-5' }),
    error => error.message === 'Hoid service unavailable'
  );
});
