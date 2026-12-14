'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateClaims } = require('./claimEvidenceValidation.cjs');

const authorization = Object.freeze({ allowed: true, evidenceIds: Object.freeze(['ev-a', 'ev-b']) });
const claim = { claimId: 'c1', kind: 'factual', text: 'A supported statement.', evidenceIds: ['ev-a'] };
const run = (a = authorization, c = [claim]) => validateClaims({ authorization: a, claims: c });

test('accepts a claim linked to authorized evidence', () => assert.equal(run().allowed, true));
test('rejects absent or denied authorization', () => {
  assert.equal(run(null).reason, 'MISSING_EVIDENCE_AUTHORIZATION');
  assert.equal(run({ allowed: false, evidenceIds: [] }).allowed, false);
});
test('rejects empty claims and unsupported claim kinds', () => {
  assert.equal(run(authorization, []).reason, 'MISSING_CLAIMS');
  assert.equal(run(authorization, [{ ...claim, kind: 'guess' }]).allowed, false);
});
test('rejects factual claims without evidence', () => {
  assert.equal(run(authorization, [{ ...claim, evidenceIds: [] }]).reason, 'INVALID_OR_UNSUPPORTED_CLAIM');
});
test('rejects references outside the authorized evidence set', () => {
  assert.equal(run(authorization, [{ ...claim, evidenceIds: ['ev-future'] }]).reason,
    'CLAIM_REFERENCES_UNAUTHORIZED_EVIDENCE');
});
test('rejects duplicate claim identifiers and duplicate references', () => {
  assert.equal(run(authorization, [claim, claim]).reason, 'DUPLICATE_CLAIM_ID');
  assert.equal(run(authorization, [{ ...claim, evidenceIds: ['ev-a', 'ev-a'] }]).reason,
    'INVALID_CLAIM_EVIDENCE_REFERENCE');
});
test('rejects malformed authorization evidence sets', () => {
  assert.equal(run({ allowed: true, evidenceIds: ['ev-a', 'ev-a'] }).allowed, false);
});
test('returns immutable validated metadata without provider prose', () => {
  const result = run();
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.claims), true);
  assert.equal(Object.isFrozen(result.claims[0]), true);
  assert.equal('text' in result.claims[0], false);
});
test('supports evidenced interpretations and recommendations', () => {
  assert.equal(run(authorization, [
    { ...claim, kind: 'interpretive' },
    { ...claim, claimId: 'c2', kind: 'recommendation', evidenceIds: ['ev-b'] }
  ]).allowed, true);
});
