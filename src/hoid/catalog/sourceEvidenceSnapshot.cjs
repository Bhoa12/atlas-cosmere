'use strict';

const { STATES, SOURCE_CLASSES, createSourceVerificationRecord } = require('./sourceVerificationContract.cjs');

const FIELDS = Object.freeze({
  'declared-index': Object.freeze(['catalogEntryId']),
  located: Object.freeze(['storageRef', 'byteLength', 'sha256']),
  parsed: Object.freeze(['containerFormat', 'packageDocumentPath']),
  'manifest-verified': Object.freeze(['manifestDigest', 'unitCount']),
  indexed: Object.freeze(['indexDigest', 'indexedUnitCount', 'contentPolicy'])
});

function ownDataRecord(value, label, nestedKeys = new Set()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(label + ' must be a plain record');
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new TypeError(label + ' must be a plain record');
  const result = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') throw new TypeError(label + ' cannot contain symbol keys');
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' cannot contain accessors');
    }
    const item = descriptor.value;
    if (nestedKeys.has(key)) {\n      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new TypeError(label + ' nested field must be a plain record');\n      const nestedProto = Object.getPrototypeOf(item);\n      if (nestedProto !== Object.prototype && nestedProto !== null) throw new TypeError(label + ' nested field must be a plain record');\n      result[key] = item;\n      continue;\n    }\n    if (item !== null && !['string', 'number', 'boolean'].includes(typeof item)) {
      throw new TypeError(label + ' values must be JSON primitives');
    }
    if (typeof item === 'number' && !Number.isFinite(item)) throw new TypeError(label + ' numbers must be finite');
    result[key] = item;
  }
  return result;
}

function snapshotEvidence(status, evidence) {
  if (!STATES.includes(status)) throw new TypeError('invalid source status');
  const copy = ownDataRecord(evidence, 'evidence');
  const expected = new Set(STATES.slice(0, STATES.indexOf(status) + 1).flatMap(state => FIELDS[state]));
  for (const key of Object.keys(copy)) {
    if (!expected.has(key)) throw new TypeError('unexpected evidence field: ' + key);
  }
  for (const state of STATES.slice(0, STATES.indexOf(status) + 1)) {
    for (const key of FIELDS[state]) {
      if (!Object.prototype.hasOwnProperty.call(copy, key)) throw new TypeError('missing evidence: ' + key);
    }
  }
  return Object.freeze(copy);
}

function createVerifiedSourceRecord(input) {
  const record = ownDataRecord(input, 'source record', new Set(['evidence']));
  const allowed = new Set(['sourceId', 'sourceClass', 'status', 'evidence']);
  for (const key of Object.keys(record)) if (!allowed.has(key)) throw new TypeError('unexpected source record field: ' + key);
  for (const key of allowed) if (!Object.prototype.hasOwnProperty.call(record, key)) throw new TypeError('missing source record field: ' + key);
  if (!SOURCE_CLASSES.includes(record.sourceClass)) throw new TypeError('invalid sourceClass');
  const evidence = snapshotEvidence(record.status, record.evidence);
  return createSourceVerificationRecord({
    sourceId: record.sourceId,
    sourceClass: record.sourceClass,
    status: record.status,
    evidence
  });
}

function advanceVerifiedSourceRecord(current, nextStatus, newEvidence) {
  const record = createVerifiedSourceRecord(current);
  const from = STATES.indexOf(record.status);
  if (STATES[from + 1] !== nextStatus) throw new Error('source verification must advance exactly one state');
  const addition = ownDataRecord(newEvidence, 'new evidence');
  const previousKeys = new Set(Object.keys(record.evidence));
  for (const key of Object.keys(addition)) {
    if (previousKeys.has(key)) throw new TypeError('evidence cannot overwrite verified field: ' + key);
  }
  const combined = Object.assign(Object.create(null), record.evidence, addition);
  return createVerifiedSourceRecord({
    sourceId: record.sourceId,
    sourceClass: record.sourceClass,
    status: nextStatus,
    evidence: combined
  });
}

module.exports = { snapshotEvidence, createVerifiedSourceRecord, advanceVerifiedSourceRecord };
