'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeProviderOutput } = require('./providerOutputBoundary.cjs');

const valid = () => ({
  answer: 'Explicación sintética.',
  claims: [{ id: 'claim-1', text: 'Hecho sintético.', evidenceIds: ['evidence-1'] }]
});

test('normalizes and deeply freezes a valid provider response', () => {
  const result = normalizeProviderOutput(valid());
  assert.equal(result.claims[0].evidenceIds[0], 'evidence-1');
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.claims[0]), true);
  assert.equal(Object.isFrozen(result.claims[0].evidenceIds), true);
});

test('rejects unknown top-level fields such as tool directives', () => {
  const value = valid();
  value.toolCall = { name: 'publish' };
  assert.throws(() => normalizeProviderOutput(value), { code: 'HOID_PROVIDER_OUTPUT_INVALID' });
});

test('rejects accessor properties without invoking them', () => {
  const value = valid();
  let invoked = false;
  Object.defineProperty(value, 'answer', { enumerable: true, get() { invoked = true; return 'x'; } });
  assert.throws(() => normalizeProviderOutput(value));
  assert.equal(invoked, false);
});

test('rejects custom prototypes and symbol keys', () => {
  const custom = Object.assign(Object.create({ polluted: true }), valid());
  assert.throws(() => normalizeProviderOutput(custom));
  const symbolic = valid();
  symbolic[Symbol('extra')] = true;
  assert.throws(() => normalizeProviderOutput(symbolic));
});

test('rejects sparse claims and evidence arrays', () => {
  const sparseClaims = valid();
  sparseClaims.claims = new Array(1);
  assert.throws(() => normalizeProviderOutput(sparseClaims));
  const sparseRefs = valid();
  sparseRefs.claims[0].evidenceIds = new Array(1);
  assert.throws(() => normalizeProviderOutput(sparseRefs));
});

test('requires every claim to cite at least one evidence ID', () => {
  const value = valid();
  value.claims[0].evidenceIds = [];
  assert.throws(() => normalizeProviderOutput(value));
});

test('rejects duplicate claim and evidence IDs', () => {
  const duplicateClaim = valid();
  duplicateClaim.claims.push({ id: 'claim-1', text: 'Otro.', evidenceIds: ['evidence-2'] });
  assert.throws(() => normalizeProviderOutput(duplicateClaim));
  const duplicateEvidence = valid();
  duplicateEvidence.claims[0].evidenceIds = ['evidence-1', 'evidence-1'];
  assert.throws(() => normalizeProviderOutput(duplicateEvidence));
});

test('enforces bounded strings and bounded claim count', () => {
  const long = valid();
  long.answer = 'x'.repeat(12001);
  assert.throws(() => normalizeProviderOutput(long));
  const tooMany = valid();
  tooMany.claims = Array.from({ length: 31 }, (_, i) => ({
    id: 'c-' + i, text: 'x', evidenceIds: ['e-' + i]
  }));
  assert.throws(() => normalizeProviderOutput(tooMany));
});

test('rejects accessor-backed array entries without invoking them', () => {
  const value = valid();
  let invoked = false;
  Object.defineProperty(value.claims, '0', {
    enumerable: true, configurable: true,
    get() { invoked = true; return { id: 'claim-1', text: 'x', evidenceIds: ['evidence-1'] }; }
  });
  assert.throws(() => normalizeProviderOutput(value));
  assert.equal(invoked, false);

  const refs = valid();
  Object.defineProperty(refs.claims[0].evidenceIds, '0', {
    enumerable: true, configurable: true,
    get() { invoked = true; return 'evidence-1'; }
  });
  assert.throws(() => normalizeProviderOutput(refs));
  assert.equal(invoked, false);
});

test('rejects actual NUL characters in provider text', () => {
  const value = valid();
  value.answer = 'before' + String.fromCharCode(0) + 'after';
  assert.throws(() => normalizeProviderOutput(value));
});
