'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createSourceVerificationRecord,
  advanceSourceVerification
} = require('./sourceVerificationContract.cjs');

const h = 'a'.repeat(64);

test('private source advances only with evidence for each stage', () => {
  let s = createSourceVerificationRecord({
    sourceId: 'cosmere-epub', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'cosmere-epub' }
  });
  s = advanceSourceVerification(s, 'located', { storageRef: 'private://cosmere.epub', byteLength: 1000, sha256: h });
  s = advanceSourceVerification(s, 'parsed', { containerFormat: 'epub', packageDocumentPath: 'OEBPS/content.opf' });
  s = advanceSourceVerification(s, 'manifest-verified', { manifestDigest: h, unitCount: 17 });
  s = advanceSourceVerification(s, 'indexed', { indexDigest: h, indexedUnitCount: 17, contentPolicy: 'metadata-and-original-summaries' });
  assert.equal(s.status, 'indexed');
  assert.equal(Object.isFrozen(s.evidence), true);
});

test('public candidate cannot be represented as privately ingested', () => {
  assert.throws(() => createSourceVerificationRecord({
    sourceId: 'new-work', sourceClass: 'public-candidate', status: 'located',
    evidence: { storageRef: 'x', byteLength: 1, sha256: h }
  }), /public candidates/);
});

test('skipped stages and downgrades are rejected', () => {
  const s = createSourceVerificationRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'declared-index',
    evidence: { catalogEntryId: 'x' }
  });
  assert.throws(() => advanceSourceVerification(s, 'parsed', {
    containerFormat: 'epub', packageDocumentPath: 'content.opf'
  }), /exactly one state/);
});

test('incomplete or malformed evidence is rejected', () => {
  assert.throws(() => createSourceVerificationRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'located',
    evidence: { storageRef: 'x', byteLength: 1 }
  }), /missing evidence/);
});

test('indexing requires an explicit no-verbatim-text policy', () => {
  const s = createSourceVerificationRecord({
    sourceId: 'x', sourceClass: 'private-epub', status: 'manifest-verified',
    evidence: { catalogEntryId: 'x', storageRef: 'x', byteLength: 1, sha256: h,
      containerFormat: 'epub', packageDocumentPath: 'content.opf',
      manifestDigest: h, unitCount: 2 }
  });
  assert.throws(() => advanceSourceVerification(s, 'indexed', {
    indexDigest: h, indexedUnitCount: 2, contentPolicy: 'full-text-copy'
  }), /must not be copied/);
});
