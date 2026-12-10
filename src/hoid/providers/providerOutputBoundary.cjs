'use strict';

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const LIMITS = Object.freeze({ answer: 12000, claims: 30, claim: 2000, evidencePerClaim: 12 });

function fail(message) {
  const error = new TypeError(message);
  error.code = 'HOID_PROVIDER_OUTPUT_INVALID';
  throw error;
}

function ownDataObject(value, label, allowedKeys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(label + ' must be an object');
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) fail(label + ' has an unsupported prototype');
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== 'string')) fail(label + ' contains symbol keys');
  for (const key of keys) {
    if (!allowedKeys.includes(key)) fail(label + ' contains an unexpected field: ' + key);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      fail(label + ' contains an accessor');
    }
  }
  return keys;
}

function boundedText(value, label, max) {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    fail(label + ' must be a non-empty string within its size limit');
  }
  if (value.includes('\u0000')) fail(label + ' contains a NUL character');
  return value;
}

/**
 * Converts untrusted provider output into a small immutable domain value.
 * This is structural validation only: it does not establish truth, entailment,
 * spoiler safety, or permission to publish.
 */
function normalizeProviderOutput(input) {
  ownDataObject(input, 'provider output', ['answer', 'claims']);
  const answer = boundedText(input.answer, 'answer', LIMITS.answer);
  const claimsInput = input.claims;
  if (!Array.isArray(claimsInput) || claimsInput.length < 1 || claimsInput.length > LIMITS.claims) {
    fail('claims must be a non-empty bounded array');
  }
  if (Object.getPrototypeOf(claimsInput) !== Array.prototype) fail('claims has an unsupported prototype');
  const claimKeys = Reflect.ownKeys(claimsInput);
  if (claimKeys.some((key) => typeof key === 'symbol')) fail('claims contains symbol keys');
  const claims = [];
  for (let index = 0; index < claimsInput.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(claimsInput, index)) fail('claims contains a sparse slot');
    const raw = claimsInput[index];
    ownDataObject(raw, 'claim ' + index, ['id', 'text', 'evidenceIds']);
    const id = raw.id;
    if (typeof id !== 'string' || !ID.test(id)) fail('claim ' + index + ' has an invalid id');
    const text = boundedText(raw.text, 'claim text', LIMITS.claim);
    const refs = raw.evidenceIds;
    if (!Array.isArray(refs) || refs.length < 1 || refs.length > LIMITS.evidencePerClaim) {
      fail('claim ' + index + ' must reference bounded evidence IDs');
    }
    if (Object.getPrototypeOf(refs) !== Array.prototype) fail('evidenceIds has an unsupported prototype');
    const evidenceIds = [];
    const seen = new Set();
    for (let j = 0; j < refs.length; j += 1) {
      if (!Object.prototype.hasOwnProperty.call(refs, j)) fail('evidenceIds contains a sparse slot');
      const ref = refs[j];
      if (typeof ref !== 'string' || !ID.test(ref) || seen.has(ref)) fail('claim ' + index + ' has an invalid or duplicate evidence ID');
      seen.add(ref);
      evidenceIds.push(ref);
    }
    claims.push(Object.freeze({ id, text, evidenceIds: Object.freeze(evidenceIds) }));
  }
  if (new Set(claims.map((claim) => claim.id)).size !== claims.length) fail('claim IDs must be unique');
  return Object.freeze({ answer, claims: Object.freeze(claims) });
}

module.exports = { normalizeProviderOutput, LIMITS };
