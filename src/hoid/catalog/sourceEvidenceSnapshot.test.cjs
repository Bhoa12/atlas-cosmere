'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createVerifiedSourceRecord, advanceVerifiedSourceRecord } = require('./sourceEvidenceSnapshot.cjs');
const h = 'a'.repeat(64);

function declared() {
  return createVerifiedSourceRecord({
    sourceId: 'private-source-1',
    sourceClass: 'private-epub',
    status: 'declared-index',
    evidence: { catalogEntryId: 'cosmere-epub' }
  });
}

test('copies and freezes evidence without retaining caller references', () => {
  const input = { catalogEntryId: 'cosmere-epub' };
  const record = createVerifiedSourceRecord({
    sourceId: 'private-source-1', sourceClass: 'private-epub',
    status: 'declared-index', evidence: input
  });
  input.catalogEntryId = 'replaced';
  assert.equal(record.evidence.catalogEntryId, 'cosmere-epub');
  assert.equal(Object.isFrozen(record.evidence), true);
  assert.equal(Object.getPrototypeOf(record.evidence), null);
});

test('rejects nested mutable values, symbols, and accessors', () => {
  assert.throws(() => createVerifiedSourceRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'x', extra: { mutable: true } }
  }), /unexpected evidence field|JSON primitives/);
  const accessor = { get catalogEntryId() { throw new Error('must not execute'); } };
  assert.throws(() => createVerifiedSourceRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index', evidence: accessor
  }), /accessors/);
  const symbolRecord = { catalogEntryId: 'x', [Symbol('hidden')]: 'x' };
  assert.throws(() => createVerifiedSourceRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index', evidence: symbolRecord
  }), /symbol keys/);
});

test('rejects unknown and future-stage evidence fields', () => {
  assert.throws(() => createVerifiedSourceRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'x', manifestDigest: h }
  }), /unexpected evidence field/);
});

test('advancement cannot overwrite evidence from an earlier stage', () => {
  const s = declared();
  assert.throws(() => advanceVerifiedSourceRecord(s, 'located', {
    catalogEntryId: 'attacker-value', storageRef: 'private://source',
    byteLength: 10, sha256: h
  }), /cannot overwrite verified field/);
});

test('valid sequential evidence accumulates only stage-owned fields', () => {
  let s = declared();
  s = advanceVerifiedSourceRecord(s, 'located', {
    storageRef: 'private://source', byteLength: 10, sha256: h
  });
  s = advanceVerifiedSourceRecord(s, 'parsed', {
    containerFormat: 'epub', packageDocumentPath: 'OEBPS/content.opf'
  });
  assert.equal(s.status, 'parsed');
  assert.equal(s.evidence.catalogEntryId, 'cosmere-epub');
  assert.equal(s.evidence.storageRef, 'private://source');
  assert.equal(Object.isFrozen(s.evidence), true);
});

test('public candidates cannot advance into private ingestion states', () => {
  const s = createVerifiedSourceRecord({
    sourceId: 'candidate', sourceClass: 'public-candidate',
    status: 'declared-index', evidence: { catalogEntryId: 'candidate' }
  });
  assert.throws(() => advanceVerifiedSourceRecord(s, 'located', {
    storageRef: 'private://fake', byteLength: 10, sha256: h
  }), /public candidates/);
});
