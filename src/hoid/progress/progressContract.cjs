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
      value.trim() !== value) {
    throw new TypeError(label + ' is invalid');
  }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) throw new TypeError(label + ' contains control characters');
  }
  return value;
}

function readDenseStringArray(value, label, maximum) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      value.length > maximum) {
    throw new TypeError(label + ' must be a bounded ordinary array');
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) =>
    key !== 'length' && (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key) ||
      Number(key) >= value.length))) {
    throw new TypeError(label + ' must be dense and contain no extra properties');
  }
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(label + ' must not contain holes or accessors');
    }
    result.push(requireId(descriptor.value, label + ' item'));
  }
  return result;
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

  const manifestIds = readDenseStringArray(manifestRecord.unitIds, 'manifest unitIds', 100000);
  const known = new Set(manifestIds);
  if (known.size !== manifestIds.length) throw new TypeError('manifest contains duplicate unit ids');

  const completed = readDenseStringArray(snapshot.completedUnitIds, 'completedUnitIds', known.size);
  const seen = new Set();
  for (const id of completed) {
    if (!known.has(id)) throw new Error('progress references a unit outside the manifest');
    if (seen.has(id)) throw new TypeError('completedUnitIds contains duplicates');
    seen.add(id);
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
