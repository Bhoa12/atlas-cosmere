'use strict';

const http = require('node:http');

const MAX_BODY_BYTES = 16 * 1024;

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(payload);
}

async function readJson(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const error = new Error('body_too_large');
      error.code = 'BODY_TOO_LARGE';
      throw error;
    }
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('invalid_json');
    error.code = 'INVALID_JSON';
    throw error;
  }
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    const error = new Error('invalid_body');
    error.code = 'INVALID_BODY';
    throw error;
  }
  return value;
}

/**
 * Creates a provider-neutral HTTP boundary. Trust decisions remain inside
 * injected server-side ports; request fields can never supply identity/progress.
 */
function createHoidServer({
  authenticate,
  executeAnswer,
  maxBodyBytes = MAX_BODY_BYTES
} = {}) {
  if (typeof authenticate !== 'function' || typeof executeAnswer !== 'function') {
    throw new TypeError('authenticate and executeAnswer ports are required');
  }
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1) {
    throw new TypeError('maxBodyBytes must be a positive safe integer');
  }

  return http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/healthz') {
      return json(res, 200, { status: 'ok', readiness: 'transport-only' });
    }
    if (req.method !== 'POST' || req.url !== '/v1/answers') {
      return json(res, 404, { error: 'not_found' });
    }
    if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) {
      return json(res, 415, { error: 'unsupported_media_type' });
    }

    try {
      const session = await authenticate(req);
      if (!session || typeof session.readerId !== 'string' || !session.readerId.trim()) {
        return json(res, 401, { error: 'unauthenticated' });
      }

      const body = await readJson(req, maxBodyBytes);
      if (typeof body.question !== 'string' || !body.question.trim() || body.question.length > 8000) {
        return json(res, 400, { error: 'invalid_question' });
      }

      // Deliberately do not forward client-supplied readerId, progress, evidence,
      // provider selection, or publication flags.
      const result = await executeAnswer(Object.freeze({
        readerId: session.readerId,
        question: body.question.trim(),
        idempotencyKey: typeof req.headers['idempotency-key'] === 'string'
          ? req.headers['idempotency-key']
          : null
      }));

      if (!result || result.status !== 'published' ||
          typeof result.answerId !== 'string' || typeof result.content !== 'string') {
        return json(res, 503, { error: 'answer_unavailable' });
      }
      return json(res, 200, {
        status: 'published',
        answerId: result.answerId,
        content: result.content
      });
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') return json(res, 413, { error: 'payload_too_large' });
      if (error?.code === 'INVALID_JSON') return json(res, 400, { error: 'invalid_json' });
      return json(res, 503, { error: 'answer_unavailable' });
    }
  });
}

module.exports = { createHoidServer, MAX_BODY_BYTES };
