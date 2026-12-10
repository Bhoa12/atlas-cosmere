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
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') fail(label + ' contains symbol keys');
    if (!allowedKeys.includes(key)) fail(label + ' contains an unexpected field: ' + key);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) fail(label + ' contains an accessor');
  }
}

function denseDataArray(value, label, max) {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) fail(label + ' must be a non-empty bounded array');
  if (Object.getPrototypeOf(value) !== Array.prototype) fail(label + ' has an unsupported prototype');
  for (const key of Reflect.ownKeys(value)) {
    if (key === 'length') continue;
    if (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length) {
      fail(label + ' contains an unexpected property');
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) fail(label + ' contains an accessor');
  }
  for (let i = 0; i < value.length; i += 1) {
    if (!Object.prototype.hasOwnProperty.call(value, i)) fail(label + ' contains a sparse slot');
  }
}

function boundedText(value, label, max) {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) fail(label + ' must be a non-empty string within its size limit');
  if (value.includes('\\u0000')) fail(label + ' contains a NUL character');
  return value;
}

/**
 * Converts untrusted provider output into a small immutable domain value.
 * Structural validation only; it does not establish truth, entailment,
 * spoiler safety, or permission to publish.
 */
function normalizeProviderOutput(input) {
  ownDataObject(input, 'provider output', ['answer', 'claims']);
  const answer = boundedText(input.answer, 'answer', LIMITS.answer);
  const claimsInput = input.claims;
  denseDataArray(claimsInput, 'claims', LIMITS.claims);
  const claims = [];
  for (let index = 0; index < claimsInput.length; index += 1) {
    const raw = claimsInput[index];
    ownDataObject(raw, 'claim ' + index, ['id', 'text', 'evidenceIds']);
    const id = raw.id;
    if (typeof id !== 'string' || !ID.test(id)) fail('claim ' + index + ' has an invalid id');
    const text = boundedText(raw.text, 'claim text', LIMITS.claim);
    const refs = raw.evidenceIds;
    denseDataArray(refs, 'claim evidenceIds', LIMITS.evidencePerClaim);
    const evidenceIds = [];
    const seen = new Set();
    for (let j = 0; j < refs.length; j += 1) {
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
