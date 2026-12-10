'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProgress, applyProgressEvent } = require('./progressLedger.cjs');
const outline = ['ch-01','ch-02','ch-03','ch-04'];
const initial = Object.freeze({ schemaVersion:1, workId:'mistborn-final-empire', editionId:'edition-a',
  revision:0, completedThrough:null, currentChapter:'ch-01', updatedAt:'2026-12-10T00:00:00.000Z' });
test('accepts a valid initial progress record', () => assert.equal(validateProgress(initial, outline).ok, true));
test('rejects unknown and duplicate outline identifiers', () => {
  assert.equal(validateProgress(initial, ['ch-01','ch-01']).code, 'INVALID_STATE');
});
test('completes a chapter and advances current locator', () => {
  const r = applyProgressEvent(initial,{type:'complete_through',chapterId:'ch-01',expectedRevision:0},outline);
  assert.equal(r.state.completedThrough,'ch-01'); assert.equal(r.state.currentChapter,'ch-02');
});
test('blocks a future chapter jump', () => {
  assert.equal(applyProgressEvent(initial,{type:'set_current',chapterId:'ch-03',expectedRevision:0},outline).code,'FUTURE_CHAPTER');
});
test('cannot mark a later chapter complete while skipping unread chapters', () => {\n  assert.equal(applyProgressEvent(initial,{type:'complete_through',chapterId:'ch-03',expectedRevision:0},outline).code,'FUTURE_CHAPTER');\n});\ntest('rejects stale concurrent updates', () => {
  assert.equal(applyProgressEvent(initial,{type:'set_current',chapterId:'ch-01',expectedRevision:2},outline).code,'STALE_REVISION');
});
test('rewind immediately lowers the completed boundary', () => {
  const progressed = {...initial, revision:1, completedThrough:'ch-03', currentChapter:'ch-04'};
  const r = applyProgressEvent(progressed,{type:'rewind_to',chapterId:'ch-02',expectedRevision:1},outline);
  assert.equal(r.state.completedThrough,'ch-01'); assert.equal(r.state.currentChapter,'ch-02');
});
test('does not mutate the supplied state', () => {
  applyProgressEvent(initial,{type:'set_current',chapterId:'ch-01',expectedRevision:0},outline);
  assert.equal(initial.revision,0);
});
test('rejects unexpected event properties', () => {
  assert.equal(applyProgressEvent(initial,{type:'set_current',chapterId:'ch-01',expectedRevision:0,admin:true},outline).code,'INVALID_EVENT');
});
