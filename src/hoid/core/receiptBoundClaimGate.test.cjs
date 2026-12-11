'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateClaimsAgainstReceipt } = require('./receiptBoundClaimGate.cjs');

const receiptResult = {
  status: 'ok',
  receipt: { evidence: [{ evidenceId: 'ev-a' }, { evidenceId: 'ev-b' }] }
};
const response = () => ({
  answer: 'Respuesta sintética.',
  claims: [{ id: 'c1', text: 'Afirmación sintética.', evidenceIds: ['ev-a'] }]
});

test('accepts claims citing evidence in the exact authorization receipt', () => {
  const result = validateClaimsAgainstReceipt({ response: response(), receiptResult });
  assert.equal(result.status, 'ok');
  assert.equal(result.code, 'CLAIMS_BOUND_TO_RECEIPT');
  assert.equal(Object.isFrozen(result.claims[0].evidenceIds), true);
});

test('rejects a claim citing evidence outside the receipt', () => {
  const input = response();
  input.claims[0].evidenceIds = ['future-evidence'];
  assert.equal(validateClaimsAgainstReceipt({ response: input, receiptResult }).code,
    'UNAUTHORIZED_CLAIM_EVIDENCE');
});

test('rejects missing or failed receipts', () => {
  assert.equal(validateClaimsAgainstReceipt({ response: response(),
    receiptResult: { status: 'abstain' } }).code, 'MISSING_AUTHORIZATION_RECEIPT');
});

test('rejects empty citations and empty claim lists', () => {
  const input = response();
  input.claims[0].evidenceIds = [];
  assert.equal(validateClaimsAgainstReceipt({ response: input, receiptResult }).code,
    'INVALID_CLAIM');
  assert.equal(validateClaimsAgainstReceipt({ response: { answer: 'x', claims: [] },
    receiptResult }).code, 'INVALID_RESPONSE');
});

test('rejects duplicate evidence IDs and duplicate claim IDs', () => {
  const duplicateReceipt = { status: 'ok', receipt: { evidence: [
    { evidenceId: 'ev-a' }, { evidenceId: 'ev-a' }
  ] } };
  assert.equal(validateClaimsAgainstReceipt({ response: response(),
    receiptResult: duplicateReceipt }).code, 'INVALID_AUTHORIZATION_RECEIPT');
  const input = response();
  input.claims.push({ ...input.claims[0] });
  assert.equal(validateClaimsAgainstReceipt({ response: input, receiptResult }).code,
    'INVALID_CLAIM');
});

test('rejects provider directives and unknown response fields', () => {
  const input = { ...response(), toolCalls: [{ name: 'publish' }] };
  assert.equal(validateClaimsAgainstReceipt({ response: input, receiptResult }).code,
    'INVALID_RESPONSE');
});

test('returns detached, frozen claim metadata', () => {
  const input = response();
  const result = validateClaimsAgainstReceipt({ response: input, receiptResult });
  input.claims[0].text = 'mutated';
  assert.equal(result.claims[0].text, 'Afirmación sintética.');
  assert.equal(Object.isFrozen(result.claims), true);
});

test('rejects malformed inputs', () => {
  assert.equal(validateClaimsAgainstReceipt({ response: null, receiptResult }).code,
    'INVALID_INPUT');
});
