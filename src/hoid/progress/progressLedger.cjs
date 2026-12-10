'use strict';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

function fail(code) { return { ok: false, code }; }
function validateOutline(outline) {
  if (!Array.isArray(outline) || outline.length === 0) return fail('INVALID_OUTLINE');
  const seen = new Set();
  for (const id of outline) {
    if (typeof id !== 'string' || !id.trim() || seen.has(id)) return fail('INVALID_OUTLINE');
    seen.add(id);
  }
  return { ok: true };
}
function validateProgress(state, outline) {
  const valid = validateOutline(outline);
  if (!valid.ok || !isRecord(state)) return fail('INVALID_STATE');
  const keys = ['schemaVersion','workId','editionId','revision','completedThrough','currentChapter','updatedAt'];
  if (Reflect.ownKeys(state).some(k => typeof k !== 'string' || !keys.includes(k))) return fail('INVALID_STATE');
  if (keys.some(k => !own(state, k))) return fail('INVALID_STATE');
  if (state.schemaVersion !== 1 || typeof state.workId !== 'string' || !state.workId ||
      typeof state.editionId !== 'string' || !state.editionId ||
      !Number.isSafeInteger(state.revision) || state.revision < 0 ||
      !Number.isFinite(Date.parse(state.updatedAt))) return fail('INVALID_STATE');
  const completed = state.completedThrough === null ? -1 : outline.indexOf(state.completedThrough);
  const current = state.currentChapter === null ? -1 : outline.indexOf(state.currentChapter);
  if (completed < -1 || current < -1 || (completed === -1 && state.completedThrough !== null) ||
      (current === -1 && state.currentChapter !== null) || current > completed + 1 ||
      completed >= outline.length) return fail('INVALID_STATE');
  return { ok: true };
}
function applyProgressEvent(state, event, outline, now = new Date().toISOString()) {
  const checked = validateProgress(state, outline);
  if (!checked.ok || !isRecord(event)) return fail('INVALID_INPUT');
  if (Reflect.ownKeys(event).some(k => typeof k !== 'string' ||
      !['type','expectedRevision','chapterId'].includes(k))) return fail('INVALID_EVENT');
  if (!Number.isSafeInteger(event.expectedRevision) || event.expectedRevision !== state.revision)
    return fail('STALE_REVISION');
  if (!['complete_through','set_current','rewind_to'].includes(event.type)) return fail('INVALID_EVENT');
  const target = outline.indexOf(event.chapterId);
  if (target < 0) return fail('UNKNOWN_CHAPTER');
  const completed = state.completedThrough === null ? -1 : outline.indexOf(state.completedThrough);
  let nextCompleted = completed, nextCurrent = state.currentChapter;
  if (event.type === 'complete_through') {
    if (target < completed) return fail('USE_REWIND');
    if (target > completed + 1) return fail('FUTURE_CHAPTER');
    nextCompleted = target;
    nextCurrent = target + 1 < outline.length ? outline[target + 1] : null;
  } else if (event.type === 'set_current') {
    if (target > completed + 1) return fail('FUTURE_CHAPTER');
    nextCurrent = event.chapterId;
  } else {
    nextCompleted = target - 1;
    nextCurrent = event.chapterId;
  }
  const next = Object.freeze({ schemaVersion: 1, workId: state.workId, editionId: state.editionId,
    revision: state.revision + 1, completedThrough: nextCompleted < 0 ? null : outline[nextCompleted],
    currentChapter: nextCurrent, updatedAt: now });
  return { ok: true, state: next };
}
module.exports = { validateOutline, validateProgress, applyProgressEvent };
