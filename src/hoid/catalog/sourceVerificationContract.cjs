'use strict';

const STATES = Object.freeze([
  'declared-index',
  'located',
  'parsed',
  'manifest-verified',
  'indexed'
]);
const SOURCE_CLASSES = Object.freeze(['private-epub', 'public-candidate']);

function plainRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(label + ' must be a plain record');
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') throw new TypeError(label + ' cannot contain symbol keys');
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) {
      throw new TypeError(label + ' cannot contain accessors');
    }
  }
  return value;
}

function nonEmpty(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value ||
      /[\p{Cc}]/u.test(value)) throw new TypeError(label + ' is invalid');
  return value;
}

function safeCount(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(label + ' must be a non-negative safe integer');
  return value;
}

function validateEvidence(state, evidence) {
  plainRecord(evidence, 'evidence');
  const required = {
    'declared-index': ['catalogEntryId'],
    located: ['storageRef', 'byteLength', 'sha256'],
    parsed: ['containerFormat', 'packageDocumentPath'],
    'manifest-verified': ['manifestDigest', 'unitCount'],
    indexed: ['indexDigest', 'indexedUnitCount', 'contentPolicy']
  }[state];
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(evidence, key)) throw new TypeError('missing evidence: ' + key);
  }
  if (state === 'declared-index') nonEmpty(evidence.catalogEntryId, 'catalogEntryId');
  if (state === 'located') {
    nonEmpty(evidence.storageRef, 'storageRef');
    if (safeCount(evidence.byteLength, 'byteLength') < 1) throw new TypeError('byteLength must be positive');
    if (!/^[a-f0-9]{64}$/.test(evidence.sha256)) throw new TypeError('sha256 must be lowercase hex');
  }
  if (state === 'parsed') {
    if (evidence.containerFormat !== 'epub') throw new TypeError('unsupported container format');
    nonEmpty(evidence.packageDocumentPath, 'packageDocumentPath');
  }
  if (state === 'manifest-verified') {
    if (!/^[a-f0-9]{64}$/.test(evidence.manifestDigest)) throw new TypeError('invalid manifestDigest');
    if (safeCount(evidence.unitCount, 'unitCount') < 1) throw new TypeError('unitCount must be positive');
  }
  if (state === 'indexed') {
    if (!/^[a-f0-9]{64}$/.test(evidence.indexDigest)) throw new TypeError('invalid indexDigest');
    if (safeCount(evidence.indexedUnitCount, 'indexedUnitCount') < 1) throw new TypeError('indexedUnitCount must be positive');
    if (evidence.contentPolicy !== 'metadata-and-original-summaries') {
      throw new TypeError('protected source text must not be copied into the index');
    }
  }
}

function createSourceVerificationRecord(input) {
  plainRecord(input, 'source record');
  const keys = ['sourceId', 'sourceClass', 'status', 'evidence'];
  if (Reflect.ownKeys(input).length !== keys.length || keys.some(k => !Object.prototype.hasOwnProperty.call(input, k))) {
    throw new TypeError('source record has missing or unknown fields');
  }
  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  if (!SOURCE_CLASSES.includes(input.sourceClass)) throw new TypeError('invalid sourceClass');
  if (!STATES.includes(input.status)) throw new TypeError('invalid source status');
  if (input.sourceClass === 'public-candidate' && input.status !== 'declared-index') {
    throw new Error('public candidates cannot be treated as privately ingested sources');
  }
  validateEvidence(input.status, input.evidence);
  return Object.freeze({
    sourceId,
    sourceClass: input.sourceClass,
    status: input.status,
    evidence: Object.freeze({ ...input.evidence })
  });
}

function advanceSourceVerification(current, nextStatus, evidence) {
  const record = createSourceVerificationRecord(current);
  const from = STATES.indexOf(record.status);
  const to = STATES.indexOf(nextStatus);
  if (to !== from + 1) throw new Error('source verification must advance exactly one state');
  const mergedEvidence = { ...record.evidence, ...plainRecord(evidence, 'new evidence') };
  return createSourceVerificationRecord({
    sourceId: record.sourceId,
    sourceClass: record.sourceClass,
    status: nextStatus,
    evidence: mergedEvidence
  });
}

module.exports = {
  STATES,
  SOURCE_CLASSES,
  createSourceVerificationRecord,
  advanceSourceVerification
};
