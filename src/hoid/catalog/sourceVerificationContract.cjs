'use strict';

const STATES = Object.freeze([
  'declared-index', 'located', 'parsed', 'manifest-verified', 'indexed'
]);
const SOURCE_CLASSES = Object.freeze(['private-epub', 'public-candidate']);
const EVIDENCE_FIELDS = Object.freeze({
  'declared-index': ['catalogEntryId'],
  located: ['catalogEntryId', 'storageRef', 'byteLength', 'sha256'],
  parsed: ['catalogEntryId', 'storageRef', 'byteLength', 'sha256', 'containerFormat', 'packageDocumentPath'],
  'manifest-verified': ['catalogEntryId', 'storageRef', 'byteLength', 'sha256', 'containerFormat', 'packageDocumentPath', 'manifestDigest', 'unitCount'],
  indexed: ['catalogEntryId', 'storageRef', 'byteLength', 'sha256', 'containerFormat', 'packageDocumentPath', 'manifestDigest', 'unitCount', 'indexDigest', 'indexedUnitCount', 'contentPolicy']
});

function plainRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(label + ' must be a plain record');
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') throw new TypeError(label + ' cannot contain symbol keys');
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' cannot contain accessors');
    }
  }
  return value;
}

function nonEmpty(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value ||
      /[\\p{Cc}]/u.test(value)) throw new TypeError(label + ' is invalid');
  return value;
}

function safeCount(value, label, positive = false) {
  if (!Number.isSafeInteger(value) || value < (positive ? 1 : 0)) {
    throw new TypeError(label + ' must be a ' + (positive ? 'positive' : 'non-negative') + ' safe integer');
  }
  return value;
}

function digest(value, label) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) {
    throw new TypeError(label + ' must be a lowercase SHA-256 digest');
  }
}

function snapshotEvidence(value, state) {
  plainRecord(value, 'evidence');
  const allowed = EVIDENCE_FIELDS[state];
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !allowed.includes(key)) {
      throw new TypeError('evidence contains unknown field: ' + String(key));
    }
  }
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw new TypeError('missing evidence: ' + key);
    }
  }

  const copy = Object.create(null);
  for (const key of allowed) {
    const item = value[key];
    if (item !== null && typeof item === 'object') {
      throw new TypeError('evidence values must be immutable primitives');
    }
    copy[key] = item;
  }

  nonEmpty(copy.catalogEntryId, 'catalogEntryId');
  if (allowed.includes('storageRef')) {
    nonEmpty(copy.storageRef, 'storageRef');
    safeCount(copy.byteLength, 'byteLength', true);
    digest(copy.sha256, 'sha256');
  }
  if (allowed.includes('containerFormat')) {
    if (copy.containerFormat !== 'epub') throw new TypeError('unsupported container format');
    nonEmpty(copy.packageDocumentPath, 'packageDocumentPath');
  }
  if (allowed.includes('manifestDigest')) {
    digest(copy.manifestDigest, 'manifestDigest');
    safeCount(copy.unitCount, 'unitCount', true);
  }
  if (allowed.includes('indexDigest')) {
    digest(copy.indexDigest, 'indexDigest');
    safeCount(copy.indexedUnitCount, 'indexedUnitCount', true);
    if (copy.contentPolicy !== 'metadata-and-original-summaries') {
      throw new TypeError('protected source text must not be copied into the index');
    }
  }
  return Object.freeze(copy);
}

function createSourceVerificationRecord(input) {
  plainRecord(input, 'source record');
  const keys = ['sourceId', 'sourceClass', 'status', 'evidence'];
  if (Reflect.ownKeys(input).length !== keys.length ||
      keys.some(key => !Object.prototype.hasOwnProperty.call(input, key))) {
    throw new TypeError('source record has missing or unknown fields');
  }
  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  if (!SOURCE_CLASSES.includes(input.sourceClass)) throw new TypeError('invalid sourceClass');
  if (!STATES.includes(input.status)) throw new TypeError('invalid source status');
  if (input.sourceClass === 'public-candidate' && input.status !== 'declared-index') {
    throw new Error('public candidates cannot be treated as privately ingested sources');
  }
  return Object.freeze({
    sourceId,
    sourceClass: input.sourceClass,
    status: input.status,
    evidence: snapshotEvidence(input.evidence, input.status)
  });
}

function advanceSourceVerification(current, nextStatus, evidence) {
  const record = createSourceVerificationRecord(current);
  const from = STATES.indexOf(record.status);
  const to = STATES.indexOf(nextStatus);
  if (to !== from + 1) throw new Error('source verification must advance exactly one state');
  const additions = plainRecord(evidence, 'new evidence');
  const merged = Object.assign(Object.create(null), record.evidence);
  for (const key of Reflect.ownKeys(additions)) {
    if (typeof key !== 'string' || Object.prototype.hasOwnProperty.call(merged, key)) {
      throw new TypeError('new evidence cannot replace or duplicate an existing field');
    }
    const descriptor = Object.getOwnPropertyDescriptor(additions, key);
    merged[key] = descriptor.value;
  }
  return createSourceVerificationRecord({
    sourceId: record.sourceId,
    sourceClass: record.sourceClass,
    status: nextStatus,
    evidence: merged
  });
}

module.exports = { STATES, SOURCE_CLASSES, createSourceVerificationRecord, advanceSourceVerification };
