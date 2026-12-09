'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidenceForProgress } = require('./evidenceProgressGate.cjs');

const progress = {
  workId: 'mistborn-final-empire',
  editionId: 'edition-a',
  lastCompletedOrdinal: 8,
  revision: 3
};
const evidence = {
  workId: 'mistborn-final-empire',
  editionId: 'edition-a',
  chapterOrdinal: 8,
  locatorVerified: true,
  sourceVerified: true,
  progressRevision: 3
};

test('allows verified evidence at the completed boundary', () => {
  assert.equal(authorizeEvidenceForProgress(progress, evidence).allowed, true);
});

test('blocks evidence from a later chapter', () => {
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, chapterOrdinal: 9
  }).reason, 'beyond_progress');
});

test('blocks evidence from another work or edition', () => {
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, workId: 'stormlight'
  }).reason, 'work_mismatch');
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, editionId: 'edition-b'
  }).reason, 'edition_mismatch');
});

test('blocks stale progress snapshots', () => {
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, progressRevision: 2
  }).reason, 'stale_progress');
});

test('blocks unverified sources and locators', () => {
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, sourceVerified: false
  }).reason, 'unverified_source_or_locator');
  assert.equal(authorizeEvidenceForProgress(progress, {
    ...evidence, locatorVerified: false
  }).reason, 'unverified_source_or_locator');
});

test('fails closed on malformed input and accessors', () => {
  assert.equal(authorizeEvidenceForProgress(null, evidence).allowed, false);
  const hostile = Object.defineProperty({}, 'workId', {
    enumerable: true, get() { throw new Error('must not execute'); }
  });
  assert.equal(authorizeEvidenceForProgress(hostile, evidence).reason, 'invalid_input');
  const withSymbol = { ...progress, [Symbol('unexpected')]: true };
  assert.equal(authorizeEvidenceForProgress(withSymbol, evidence).reason, 'invalid_input');
});
