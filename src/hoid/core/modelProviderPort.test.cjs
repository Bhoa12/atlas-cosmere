'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateModelRequest, normalizeModelResult, createModelProviderPort
} = require('./modelProviderPort.cjs');

const request = () => ({
  requestId: 'req-1',
  policyVersion: 'reading-policy-v1',
  messages: [{ role: 'user', content: 'Explain this approved summary.' }],
  responseFormat: 'text',
  maxOutputTokens: 512
});

test('accepts a bounded provider-neutral request', () => {
  assert.deepEqual(validateModelRequest(request()), { ok: true });
});

test('rejects unknown fields, including raw source payloads', () => {
  assert.equal(validateModelRequest({ ...request(), rawEpubText: 'private' }).error,
    'request:unknown_field');
});

test('rejects sparse message arrays', () => {
  const value = request();
  value.messages = new Array(1);
  assert.equal(validateModelRequest(value).error, 'request:sparse_messages');
});

test('rejects invalid roles and unbounded output limits', () => {
  const value = request();
  value.messages[0].role = 'tool';
  assert.equal(validateModelRequest(value).error, 'request:invalid_message');
  assert.equal(validateModelRequest({ ...request(), maxOutputTokens: 9000 }).error,
    'request:invalid_token_limit');
});

test('normalizes valid provider results', () => {
  const result = normalizeModelResult({ text: 'Answer', finishReason: 'stop', outputTokens: 12 });
  assert.equal(result.ok, true);
  assert.equal(result.value.outputTokens, 12);
});

test('rejects malformed or provider-specific result fields', () => {
  assert.equal(normalizeModelResult({ text: 'x', finishReason: 'stop', raw: {} }).error,
    'result:invalid_shape');
});

test('contains adapter errors and returns a stable failure', async () => {
  const port = createModelProviderPort({ async generate() { throw new Error('secret'); } });
  assert.equal((await port.generate(request())).error, 'provider:generation_failed');
});

test('keeps provider implementation replaceable', async () => {
  const port = createModelProviderPort({
    async generate(input) {
      assert.equal(input.requestId, 'req-1');
      return { text: 'Safe draft', finishReason: 'stop' };
    }
  });
  assert.equal((await port.generate(request())).value.text, 'Safe draft');
});
