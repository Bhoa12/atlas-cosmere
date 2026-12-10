'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateEvidenceScope, filterEvidenceScope, validateManifest } = require('./evidenceLedger.cjs');

const manifest = { workId: 'mistborn-1', editionId: 'es-edition-a', revision: 'nav-3',
  chapterIds: ['c1', 'c2', 'c3', 'c4'] };
const session = { workId: 'mistborn-1', editionId: 'es-edition-a',
  manifestRevision: 'nav-3', completedThrough: 1 };
const evidence = (ordinal, extra = {}) => ({ workId: manifest.workId,
  editionId: manifest.editionId, chapterOrdinal: ordinal,
  chapterId: manifest.chapterIds[ordinal], ...extra });

test('allows evidence through the completed chapter, including the current boundary', () => {
  assert.equal(evaluateEvidenceScope({ manifest, session, evidence: evidence(1) }).allowed, true);
});
test('blocks future chapters', () => {
  assert.equal(evaluateEvidenceScope({ manifest, session, evidence: evidence(2) }).reason, 'FUTURE_CHAPTER');
});
test('fails closed when the session is bound to another manifest revision', () => {
  assert.equal(evaluateEvidenceScope({ manifest, session: { ...session, manifestRevision: 'nav-2' },
    evidence: evidence(0) }).reason, 'SESSION_MANIFEST_MISMATCH');
});
test('rejects a chapter id/ordinal mismatch', () => {
  assert.equal(evaluateEvidenceScope({ manifest, session,
    evidence: evidence(0, { chapterId: 'forged' }) }).reason, 'INVALID_EVIDENCE_LOCATOR');
});
test('requires explicit cross-work grant with its own progress boundary', () => {
  const other = { workId: 'elantris', editionId: 'es-elantris', manifestRevision: 'nav-1',
    chapterOrdinal: 2, chapterId: 'e3' };
  assert.equal(evaluateEvidenceScope({ manifest, session, evidence: other }).allowed, false);
  assert.equal(evaluateEvidenceScope({ manifest, session, evidence: other,
    grants: [{ workId: 'elantris', editionId: 'es-elantris', manifestRevision: 'nav-1',
      completedThrough: 2, chapterIds: ['e1', 'e2', 'e3'] }] }).allowed, true);
});
test('filters into separate allow and reject collections', () => {
  const result = filterEvidenceScope({ manifest, session, evidence: [evidence(0), evidence(3)] });
  assert.equal(result.allowed.length, 1);
  assert.equal(result.rejected[0].reason, 'FUTURE_CHAPTER');
});
test('rejects ambiguous manifests with duplicate chapter identifiers', () => {
  assert.throws(() => validateManifest({ ...manifest, chapterIds: ['x', 'x'] }), /unique/);
});
test('rejects non-canonical and unsafe cursors', () => {
  assert.throws(() => validateManifest({ ...manifest, workId: ' mistborn-1' }), /canonical/);
  assert.equal(evaluateEvidenceScope({ manifest, session: { ...session, completedThrough: 99 },
    evidence: evidence(0) }).reason, 'INVALID_READING_CURSOR');
});
