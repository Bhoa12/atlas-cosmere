'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeEvidenceBatch } = require('./authorizedEvidenceBoundary.cjs');
const context = { revision: 4, progress: [{ workId: 'a', editionId: 'ea', manifestRevision: 'ma1', chapter: 3 }] };
const evidence = { evidenceId: 'e1', workId: 'a', editionId: 'ea', manifestRevision: 'ma1', chapter: 3, sourceRef: 'src-3', content: 'synthetic' };

test('accepts evidence at the completed chapter and returns a bound receipt', () => {
  const result = authorizeEvidenceBatch(context, [evidence]);
  assert.equal(result.evidence.length, 1);
  assert.deepEqual(result.receipt, { progressRevision: 4, evidenceIds: ['e1'] });
});
test('rejects future chapters', () => assert.throws(() => authorizeEvidenceBatch(context, [{ ...evidence, chapter: 4 }]), { code: 'EVIDENCE_OUTSIDE_READING_SCOPE' }));
test('rejects edition and manifest mismatches', () => assert.throws(() => authorizeEvidenceBatch(context, [{ ...evidence, manifestRevision: 'old' }]), { code: 'EVIDENCE_OUTSIDE_READING_SCOPE' }));
test('rejects duplicate evidence IDs', () => assert.throws(() => authorizeEvidenceBatch(context, [evidence, evidence]), { code: 'DUPLICATE_EVIDENCE' }));
test('rejects mixed batches as a whole', () => assert.throws(() => authorizeEvidenceBatch(context, [evidence, { ...evidence, evidenceId: 'e2', chapter: 9 }]), { code: 'EVIDENCE_OUTSIDE_READING_SCOPE' }));
test('rejects a progress entry without edition identity', () => assert.throws(() => authorizeEvidenceBatch({ revision: 1, progress: [{ workId: 'a', chapter: 1 }] }, [evidence]), { code: 'INVALID_PROGRESS_ENTRY' }));
test('rejects empty evidence batches', () => assert.throws(() => authorizeEvidenceBatch(context, []), { code: 'INVALID_EVIDENCE_BATCH' }));
test('rejects evidence with unexpected fields', () => assert.throws(() => authorizeEvidenceBatch(context, [{ ...evidence, spoiler: true }]), { code: 'INVALID_EVIDENCE' }));
