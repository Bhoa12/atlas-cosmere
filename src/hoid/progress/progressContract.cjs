'use strict';

const SNAPSHOT_KEYS = [
  'readerId', 'workId', 'editionId', 'manifestDigest',
  'revision', 'completedUnitIds'
];

function isPlainRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function readDataRecord(value, expectedKeys, label) {
  if (!isPlainRecord(value)) throw new TypeError(label + ' must be a plain record');
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== 'string')) throw new TypeError(label + ' contains symbol keys');
  if (keys.length !== expectedKeys.length || expectedKeys.some((key) => !keys.includes(key))) {
    throw new TypeError(label + ' has missing or unknown fields');
  }
  const result = Object.create(null);
  for (const key of expectedKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' must not contain accessors');
    }
    result[key] = descriptor.value;
  }
  return result;
}

function requireId(value, label) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 200 ||
      value.trim() !== value || /[\\u0000-\\u001f\\u007f]/.test(value)) {
    throw new TypeError(label + ' is invalid');
  }
  return value;
}

/**
 * Validates one reader/work/edition progress snapshot against a verified manifest.
 * completedUnitIds is an explicit set: gaps and non-linear units are never inferred.
 */
function normalizeProgressSnapshot(input, manifest) {
  const snapshot = readDataRecord(input, SNAPSHOT_KEYS, 'progress snapshot');
  const manifestRecord = readDataRecord(manifest, ['workId', 'editionId', 'digest', 'unitIds'], 'manifest');

  const readerId = requireId(snapshot.readerId, 'readerId');
  const workId = requireId(snapshot.workId, 'workId');
  const editionId = requireId(snapshot.editionId, 'editionId');
  const manifestDigest = requireId(snapshot.manifestDigest, 'manifestDigest');

  if (workId !== manifestRecord.workId || editionId !== manifestRecord.editionId ||
      manifestDigest !== manifestRecord.digest) {
    throw new Error('progress snapshot does not match the verified manifest scope');
  }
  if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1) {
    throw new TypeError('revision must be a positive safe integer');
  }
  if (!Array.isArray(manifestRecord.unitIds) || manifestRecord.unitIds.length > 100000) {
    throw new TypeError('manifest unitIds must be a bounded array');
  }
  const known = new Set();
  for (const id of manifestRecord.unitIds) {
    requireId(id, 'manifest unit id');
    if (known.has(id)) throw new TypeError('manifest contains duplicate unit ids');
    known.add(id);
  }
  if (!Array.isArray(snapshot.completedUnitIds) || snapshot.completedUnitIds.length > known.size) {
    throw new TypeError('completedUnitIds must be a bounded array');
  }
  const completed = [];
  const seen = new Set();
  for (const id of snapshot.completedUnitIds) {
    requireId(id, 'completed unit id');
    if (!known.has(id)) throw new Error('progress references a unit outside the manifest');
    if (seen.has(id)) throw new TypeError('completedUnitIds contains duplicates');
    seen.add(id);
    completed.push(id);
  }

  return Object.freeze({
    readerId,
    workId,
    editionId,
    manifestDigest,
    revision: snapshot.revision,
    completedUnitIds: Object.freeze(completed)
  });
}

module.exports = { normalizeProgressSnapshot };
