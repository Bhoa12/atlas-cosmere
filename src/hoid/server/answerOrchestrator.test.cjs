'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAnswerOrchestrator } = require('./answerOrchestrator.cjs');

const progress = () => ({
  readerId: 'reader-1', workId: 'mistborn-1', editionId: 'edition-a',
  completedUnit: 12, revision: 4, manifestHash: 'sha256:manifest'
});
function fixture(overrides = {}) {
  const calls = [];
  const ports = {
    readProgress: async () => { calls.push('progress'); return progress(); },
    retrieveEvidence: async () => { calls.push('retrieve'); return [{ id: 'ev-1' }]; },
    authorizeEvidence: async () => { calls.push('authorize'); return { allowed: true, evidenceIds: ['ev-1'] }; },
    generate: async () => { calls.push('generate'); return { text: 'A supported explanation.', claims: [{ id: 'claim-1' }] }; },
    validateClaims: async ({ claims }) => { calls.push('claims'); return { valid: true, validatedClaims: claims.map(c => ({ ...c, validated: true })) }; },
    assessSpoilers: async () => { calls.push('spoilers'); return { safe: true }; },
    publishAtomically: async () => { calls.push('publish'); return { status: 'published', responseId: 'response-1' }; },
    ...overrides
  };
  return { answer: createAnswerOrchestrator(ports), calls };
}
const request = { readerId: 'reader-1', workId: 'mistborn-1', editionId: 'edition-a', question: 'Explain this chapter' };

test('requires every port', () => assert.throws(() => createAnswerOrchestrator({}), /port/));
test('publishes only after all gates pass', async () => {
  const f = fixture();
  const result = await f.answer(request);
  assert.equal(result.status, 'published');
  assert.deepEqual(f.calls, ['progress','retrieve','authorize','generate','claims','spoilers','progress','publish']);
});
test('rejects invalid client request without invoking ports', async () => {
  const f = fixture();
  assert.equal((await f.answer({ ...request, readerId: '' })).reason, 'invalid_request');
  assert.deepEqual(f.calls, []);
});
test('abstains when progress belongs to another reader', async () => {
  const f = fixture({ readProgress: async () => ({ ...progress(), readerId: 'other' }) });
  assert.equal((await f.answer(request)).reason, 'progress_unavailable');
});
test('abstains when retrieval is empty', async () => {
  const f = fixture({ retrieveEvidence: async () => [] });
  assert.equal((await f.answer(request)).reason, 'evidence_unavailable');
});
test('abstains when authorization is incomplete', async () => {
  const f = fixture({ authorizeEvidence: async () => ({ allowed: true, evidenceIds: [] }) });
  assert.equal((await f.answer(request)).reason, 'evidence_not_authorized');
});
test('abstains when claim validation fails', async () => {
  const f = fixture({ validateClaims: async ({ claims }) => ({ valid: false, validatedClaims: claims }) });
  assert.equal((await f.answer(request)).reason, 'claims_unverified');
});
test('abstains when spoiler assessment is unsafe', async () => {
  const f = fixture({ assessSpoilers: async () => ({ safe: false }) });
  assert.equal((await f.answer(request)).reason, 'spoiler_risk');
});
test('discards draft if progress changes during generation', async () => {
  let reads = 0;
  const f = fixture({ readProgress: async () => (++reads === 1 ? progress() : { ...progress(), revision: 5 }) });
  assert.equal((await f.answer(request)).reason, 'progress_changed');
  assert.equal(f.calls.includes('publish'), false);
});
test('never returns generated text when publication fails', async () => {
  const f = fixture({ publishAtomically: async () => ({ status: 'pending', responseId: 'x' }) });
  const result = await f.answer(request);
  assert.equal(result.status, 'abstained');
  assert.equal(Object.hasOwn(result, 'text'), false);
});
test('normalizes dependency exceptions to abstention', async () => {
  const f = fixture({ assessSpoilers: async () => { throw new Error('secret'); } });
  assert.deepEqual(await f.answer(request), { status: 'abstained', reason: 'dependency_failure' });
});

test('rejects duplicate evidence IDs instead of accepting a non-bijective authorization', async () => {
  const f = fixture({ retrieveEvidence: async () => [{ id: 'ev-1' }, { id: 'ev-1' }] });
  assert.equal((await f.answer(request)).reason, 'evidence_not_authorized');
  assert.equal(f.calls.includes('generate'), false);
});

test('rejects authorization sets containing an extra or substituted evidence ID', async () => {
  const f = fixture({ authorizeEvidence: async () => ({ allowed: true, evidenceIds: ['ev-1', 'ev-extra'] }) });
  assert.equal((await f.answer(request)).reason, 'evidence_not_authorized');
  assert.equal(f.calls.includes('generate'), false);
});

test('publishes validator-returned canonical claims, not provider raw claims', async () => {
  let published;
  const f = fixture({
    validateClaims: async ({ claims }) => ({
      valid: true, validatedClaims: claims.map(c => ({ id: c.id, normalized: true }))
    }),
    publishAtomically: async input => {
      published = input.claims;
      return { status: 'published', responseId: 'response-2' };
    }
  });
  assert.equal((await f.answer(request)).status, 'published');
  assert.deepEqual(published, [{ id: 'claim-1', normalized: true }]);
});

test('abstains when claim validator does not return canonical claims', async () => {
  const f = fixture({ validateClaims: async () => ({ valid: true }) });
  assert.equal((await f.answer(request)).reason, 'claims_unverified');
  assert.equal(f.calls.includes('publish'), false);
});
