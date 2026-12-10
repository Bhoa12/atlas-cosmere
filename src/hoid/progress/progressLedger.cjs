'use strict';

const ALLOWED_PROGRESS_KEYS = new Set([
  'schemaVersion', 'workId', 'editionId', 'revision',
  'completedThrough', 'currentLocator', 'updatedAt'
]);

function isPlainRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function readDataRecord(value, requiredKeys) {
  if (!isPlainRecord(value)) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some(k => typeof k !== 'string' || !requiredKeys.has(k))) return null;
  const out = Object.create(null);
  for (const key of requiredKeys) {
    const d = descriptors[key];
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) return null;
    out[key] = d.value;
  }
  return out;
}

function validateProgress(input) {
  const p = readDataRecord(input, ALLOWED_PROGRESS_KEYS);
  if (!p) return { ok: false, reason: 'invalid_record' };
  if (p.schemaVersion !== 1 ||
      typeof p.workId !== 'string' || !p.workId.trim() ||
      typeof p.editionId !== 'string' || !p.editionId.trim() ||
      !Number.isSafeInteger(p.revision) || p.revision < 0 ||
      !Number.isSafeInteger(p.completedThrough) || p.completedThrough < 0 ||
      (p.currentLocator !== null &&
       (typeof p.currentLocator !== 'string' || !p.currentLocator.trim())) ||
      typeof p.updatedAt !== 'string' || !Number.isFinite(Date.parse(p.updatedAt))) {
    return { ok: false, reason: 'invalid_fields' };
  }
  return { ok: true, value: Object.freeze({ ...p }) };
}

/**
 * Applies an explicit reader action using optimistic concurrency.
 * Chapter ordinals must come from a verified edition manifest, never from
 * a model-generated guess. Rewinds are allowed but always increment revision.
 */
function applyProgressEvent(current, event, manifest) {
  const valid = validateProgress(current);
  if (!valid.ok) return { ok: false, reason: 'invalid_current_progress' };
  const e = readDataRecord(event, new Set([
    'expectedRevision', 'action', 'chapterOrdinal', 'currentLocator', 'updatedAt'
  ]));
  if (!e || !Number.isSafeInteger(e.expectedRevision) ||
      !['complete_through', 'set_current', 'rewind_to'].includes(e.action) ||
      !Number.isSafeInteger(e.chapterOrdinal) || e.chapterOrdinal < 0 ||
      (e.currentLocator !== null &&
       (typeof e.currentLocator !== 'string' || !e.currentLocator.trim())) ||
      typeof e.updatedAt !== 'string' || !Number.isFinite(Date.parse(e.updatedAt))) {
    return { ok: false, reason: 'invalid_event' };
  }
  if (e.expectedRevision !== valid.value.revision) {
    return { ok: false, reason: 'revision_conflict' };
  }
  if (!manifest || manifest.workId !== valid.value.workId ||
      manifest.editionId !== valid.value.editionId ||
      !Number.isSafeInteger(manifest.chapterCount) || manifest.chapterCount < 1 ||
      e.chapterOrdinal >= manifest.chapterCount) {
    return { ok: false, reason: 'manifest_mismatch' };
  }
  let completedThrough = valid.value.completedThrough;
  if (e.action === 'complete_through') {
    completedThrough = Math.max(completedThrough, e.chapterOrdinal);
  } else if (e.action === 'rewind_to') {
    completedThrough = Math.min(completedThrough, Math.max(0, e.chapterOrdinal - 1));
  }
  if (e.action === 'set_current' && e.chapterOrdinal <= completedThrough) {
    return { ok: false, reason: 'current_not_after_completed' };
  }
  const next = {
    schemaVersion: 1,
    workId: valid.value.workId,
    editionId: valid.value.editionId,
    revision: valid.value.revision + 1,
    completedThrough,
    currentLocator: e.currentLocator,
    updatedAt: e.updatedAt
  };
  return { ok: true, value: Object.freeze(next) };
}

module.exports = { validateProgress, applyProgressEvent };
