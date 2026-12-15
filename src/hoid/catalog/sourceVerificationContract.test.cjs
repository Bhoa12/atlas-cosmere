'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSourceVerificationRecord, advanceSourceVerification } = require('./sourceVerificationContract.cjs');
const h = 'a'.repeat(64);

function declared() {
  return createSourceVerificationRecord({
    sourceId: 'cosmere-epub', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'cosmere-epub' }
  });
}

test('evidence is copied into an immutable snapshot', () => {
  const source = { catalogEntryId: 'cosmere-epub' };
  const record = createSourceVerificationRecord({
    sourceId: 'cosmere-epub', sourceClass: 'private-epub', status: 'declared-index', evidence: source
  });
  source.catalogEntryId = 'tampered';
  assert.equal(record.evidence.catalogEntryId, 'cosmere-epub');
  assert.equal(Object.isFrozen(record.evidence), true);
  assert.equal(Object.getPrototypeOf(record.evidence), null);
});

test('nested values and unknown evidence fields are rejected', () => {
  assert.throws(() => createSourceVerificationRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'x', extra: 'unexpected' }
  }), /unknown field/);
  assert.throws(() => createSourceVerificationRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: { value: 'x' } }
  }), /immutable primitives/);
});

test('public candidates cannot be advanced into private ingestion', () => {
  assert.throws(() => createSourceVerificationRecord({
    sourceId: 'public-work', sourceClass: 'public-candidate', status: 'located',
    evidence: { catalogEntryId: 'x', storageRef: 'private://x', byteLength: 1, sha256: h }
  }), /public candidates/);
});

test('stages cannot be skipped or downgraded', () => {
  assert.throws(() => advanceSourceVerification(declared(), 'parsed', {
    storageRef: 'private://x', byteLength: 1, sha256: h, containerFormat: 'epub', packageDocumentPath: 'content.opf'
  }), /exactly one state/);
});

test('existing evidence cannot be overwritten during transition', () => {
  assert.throws(() => advanceSourceVerification(declared(), 'located', {
    catalogEntryId: 'forged', storageRef: 'private://x', byteLength: 1, sha256: h
  }), /cannot replace/);
});

test('valid sequential evidence reaches manifest-verified without mutable references', () => {
  let s = declared();
  s = advanceSourceVerification(s, 'located', { storageRef: 'private://cosmere.epub', byteLength: 4096, sha256: h });
  s = advanceSourceVerification(s, 'parsed', { containerFormat: 'epub', packageDocumentPath: 'OEBPS/content.opf' });
  s = advanceSourceVerification(s, 'manifest-verified', { manifestDigest: h, unitCount: 17 });
  assert.equal(s.status, 'manifest-verified');
  assert.equal(s.evidence.unitCount, 17);
});
