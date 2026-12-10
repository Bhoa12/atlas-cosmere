'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { answerWithSafety } = require('./answerWithSafety');

function fixture(overrides = {}) {
  const snapshot = { workId: 'mistborn-1', editionId: 'edition-a',
    revision: 4, completedThrough: 8 };
  const evidence = [{ id: 'ev-1', workId: snapshot.workId,
    editionId: snapshot.editionId, chapterOrdinal: 7 }];
  const calls = [];
  const adapters = {
    readProgress: async () => { calls.push('progress'); return { ...snapshot }; },
    retrieveEvidence: async scope => {
      calls.push('retrieve');
      assert.equal(scope.completedThrough, 8);
      return evidence;
    },
    authorizeEvidence: async items => { calls.push('authorize'); return items; },
    generateAnswer: async () => {
      calls.push('generate');
      return { answer: 'Respuesta respaldada.', claims: [{ id: 'c1' }] };
    },
    reviewAnswer: async () => {
      calls.push('review');
      return { allow: true, complete: true, spoilerFree: true, claimsSupported: true };
    },
    publishAnswerIfCurrent: payload => {
      calls.push('publish');
      assert.equal(payload.receipt.progressRevision, 4);
      assert.equal(payload.expectedProgress.revision, 4);
      return { published: true };
    },
    ...overrides
  };
  return { adapters, calls, snapshot };
}

test('publica solo tras completar toda la cadena', async () => {
  const f = fixture();
  const result = await answerWithSafety({ query: '¿Qué sabemos?', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.status, 'published');
  assert.deepEqual(f.calls, ['progress', 'retrieve', 'authorize', 'generate',
    'review', 'progress', 'publish']);
});

test('bloquea si la revisión no aprueba explícitamente los spoilers', async () => {
  const f = fixture({ reviewAnswer: async () => ({ allow: true, complete: true,
    spoilerFree: false, claimsSupported: true }) });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.status, 'blocked');
  assert.equal(f.calls.includes('publish'), false);
});

test('bloquea si el progreso cambia durante la generación', async () => {
  const f = fixture({ readProgress: (() => {
    let count = 0;
    return async () => ({ ...f.snapshot, revision: count++ === 0 ? 4 : 5 });
  })() });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.reason, 'progress_changed');
  assert.equal(f.calls.includes('publish'), false);
});

test('no permite que el autorizador introduzca evidencias ajenas', async () => {
  const f = fixture({ authorizeEvidence: async () => [{ id: 'inventada' }] });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.reason, 'invalid_authorized_evidence');
  assert.equal(f.calls.includes('publish'), false);
});

test('falla cerrado ante ausencia de evidencias', async () => {
  const f = fixture({ retrieveEvidence: async () => [] });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.reason, 'no_evidence');
  assert.equal(f.calls.includes('generate'), false);
});

test('no publica si el CAS no confirma la operación', async () => {
  const f = fixture({ publishAnswerIfCurrent: () => ({ published: false }) });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.reason, 'publication_not_confirmed');
});

test('rechaza solicitudes y adaptadores incompletos', async () => {
  assert.equal((await answerWithSafety({}, {})).status, 'blocked');
  const f = fixture();
  delete f.adapters.reviewAnswer;
  assert.equal((await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters)).reason, 'missing_adapter');
});

test('rechaza un publicador asíncrono sin confirmación CAS síncrona', async () => {
  const f = fixture({ publishAnswerIfCurrent: async () => ({ published: true }) });
  const result = await answerWithSafety({ query: 'x', workId: 'mistborn-1',
    editionId: 'edition-a' }, f.adapters);
  assert.equal(result.reason, 'async_publisher_not_supported');
});
