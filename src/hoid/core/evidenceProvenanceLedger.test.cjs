'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateEvidenceLedger, bindEvidenceToClaim } = require('./evidenceProvenanceLedger.cjs');

const digest = 'a'.repeat(64);
function fixture() {
  return {
    schemaVersion: 1, workId: 'work-a', editionId: 'edition-1', manifestRevision: 'manifest-2',
    evidence: [{
      evidenceId: 'ev-1', sourceId: 'private-epub-a', sourceRevision: 'rev-1',
      chapterId: 'chapter-4', chapterOrdinal: 4, locator: 'spine:12#section:3',
      digestAlgorithm: 'sha256', contentDigest: digest
    }]
  };
}

test('accepts metadata-only provenance records', () => {
  const result = validateEvidenceLedger(fixture());
  assert.equal(result.ok, true);
  assert.equal(result.evidence.length, 1);
});

test('rejects duplicate evidence identifiers', () => {
  const data = fixture(); data.evidence.push({ ...data.evidence[0] });
  assert.equal(validateEvidenceLedger(data).code, 'DUPLICATE_EVIDENCE_ID');
});

test('rejects invalid digest formats', () => {
  const data = fixture(); data.evidence[0].contentDigest = 'not-a-digest';
  assert.equal(validateEvidenceLedger(data).code, 'INVALID_DIGEST');
});

test('rejects missing chapter ordinals', () => {
  const data = fixture(); delete data.evidence[0].chapterOrdinal;
  assert.equal(validateEvidenceLedger(data).code, 'INVALID_CHAPTER_ORDINAL');
});

test('rejects empty evidence collections', () => {
  const data = fixture(); data.evidence = [];
  assert.equal(validateEvidenceLedger(data).code, 'INVALID_EVIDENCE_LIST');
});

test('binds claims only to evidence present in the ledger', () => {
  const ledger = validateEvidenceLedger(fixture());
  assert.equal(bindEvidenceToClaim('claim-1', ['ev-1'], ledger).ok, true);
  assert.equal(bindEvidenceToClaim('claim-1', ['ev-404'], ledger).code, 'UNKNOWN_EVIDENCE');
});

test('rejects duplicate claim bindings', () => {
  const ledger = validateEvidenceLedger(fixture());
  assert.equal(bindEvidenceToClaim('claim-1', ['ev-1', 'ev-1'], ledger).code, 'DUPLICATE_BINDING');
});

test('does not accept an invalid ledger reference', () => {
  assert.equal(bindEvidenceToClaim('claim-1', ['ev-1'], null).code, 'INVALID_LEDGER_REFERENCE');
});
