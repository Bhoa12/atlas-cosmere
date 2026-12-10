'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateClaimProvenance } = require('./claimProvenanceGate.cjs');

const valid = () => ({
  answer: 'Explicación basada en evidencias autorizadas.',
  claims: [{ id: 'c1', text: 'Afirmación verificable.', evidenceIds: ['ev-1'] }]
});

test('accepts claims citing only authorized evidence', () => {
  const result = validateClaimProvenance(valid(), ['ev-1', 'ev-2']);
  assert.equal(result.accepted, true);
  assert.equal(result.code, 'PROVENANCE_VALID');
  assert.equal(Object.isFrozen(result.claims[0].evidenceIds), true);
});

test('rejects a future or otherwise unauthorized evidence identifier', () => {
  const input = valid();
  input.claims[0].evidenceIds = ['future-ev'];
  assert.equal(validateClaimProvenance(input, ['ev-1']).code, 'UNAUTHORIZED_OR_DUPLICATE_EVIDENCE');
});

test('rejects claims without evidence', () => {
  const input = valid();
  input.claims[0].evidenceIds = [];
  assert.equal(validateClaimProvenance(input, ['ev-1']).code, 'INVALID_CLAIM_CONTENT');
});

test('rejects duplicate evidence references', () => {
  const input = valid();
  input.claims[0].evidenceIds = ['ev-1', 'ev-1'];
  assert.equal(validateClaimProvenance(input, ['ev-1']).code, 'UNAUTHORIZED_OR_DUPLICATE_EVIDENCE');
});

test('rejects duplicate claim identifiers', () => {
  const input = valid();
  input.claims.push({ ...input.claims[0] });
  assert.equal(validateClaimProvenance(input, ['ev-1']).code, 'INVALID_CLAIM_CONTENT');
});

test('rejects unknown response properties', () => {
  const input = { ...valid(), toolCalls: [{ name: 'exfiltrate' }] };
  assert.equal(validateClaimProvenance(input, ['ev-1']).code, 'INVALID_RESPONSE_SHAPE');
});

test('rejects malformed or duplicate authorization identifiers', () => {
  assert.equal(validateClaimProvenance(valid(), ['ev-1', 'ev-1']).code, 'INVALID_AUTHORIZATION_SET');
});

test('rejects an empty answer and empty claims', () => {
  assert.equal(validateClaimProvenance({ answer: ' ', claims: valid().claims }, ['ev-1']).code, 'INVALID_RESPONSE_CONTENT');
  assert.equal(validateClaimProvenance({ answer: 'ok', claims: [] }, ['ev-1']).code, 'INVALID_RESPONSE_CONTENT');
});

test('rejects non-plain objects without invoking accessors', () => {
  let invoked = false;
  const hostile = { claims: valid().claims };
  Object.defineProperty(hostile, 'answer', { enumerable: true, get() { invoked = true; return 'x'; } });
  assert.equal(validateClaimProvenance(hostile, ['ev-1']).code, 'INVALID_RESPONSE_SHAPE');
  assert.equal(invoked, false);
});
