'use strict';

function createHoidApiClient({ baseUrl, getAccessToken, fetchImpl }) {
  if (typeof baseUrl !== 'string' || !/^https:\/\//.test(baseUrl)) {
    throw new TypeError('baseUrl must use HTTPS');
  }
  if (typeof getAccessToken !== 'function' || typeof fetchImpl !== 'function') {
    throw new TypeError('getAccessToken and fetchImpl are required');
  }

  const root = baseUrl.replace(/\/+$/, '');

  return Object.freeze({
    async ask({ question, requestId }) {
      if (typeof question !== 'string' || !question.trim() || question.length > 8000) {
        throw new TypeError('question must contain 1–8000 characters');
      }
      if (typeof requestId !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(requestId)) {
        throw new TypeError('requestId is invalid');
      }

      const token = await getAccessToken();
      if (typeof token !== 'string' || !token.trim()) {
        throw new Error('Authentication required');
      }

      const response = await fetchImpl(root + '/v1/answers', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + token,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        cache: 'no-store',
        body: JSON.stringify({ question: question.trim(), requestId })
      });

      if (!response || !response.ok) {
        throw new Error('Hoid service unavailable');
      }
      const payload = await response.json();
      if (!payload || payload.status !== 'published' ||
          typeof payload.answerId !== 'string' ||
          typeof payload.content !== 'string' ||
          !Array.isArray(payload.citations)) {
        throw new Error('Hoid returned an invalid publication envelope');
      }
      return Object.freeze({
        answerId: payload.answerId,
        content: payload.content,
        citations: Object.freeze(payload.citations.slice())
      });
    }
  });
}

module.exports = { createHoidApiClient };
