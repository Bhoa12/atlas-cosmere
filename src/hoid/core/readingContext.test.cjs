'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReadingContextService } = require('./readingContext.cjs');

const progress = (workId, chapter = 12) => ({
  readerId: 'reader-1', workId, editionId: 'edition-1', manifestRevision: 'manifest-1',
  revision: 3, completedThroughChapter: chapter, receipt: 'opaque-receipt'
});
const evidence = (workId, end = 8, evidenceId = 'ev-1') => ({
  evidenceId, workId, editionId: 'edition-1', manifestRevision: 'manifest-1',
  chapterStart: 2, chapterEnd: end
});
const service = () => createReadingContextService({
  verifyReceipt: async () => true,
  verifyEvidence: async () => true
});

test('authorizes evidence independently for each work and returns metadata only', async () => {
  const result = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a', 12), progress('work-b', 5)],
    evidence: [evidence('work-a', 10, 'a'), evidence('work-b', 5, 'b')]
  });
  assert.equal(result.ok, true);
  assert.equal(result.context.works.length, 2);
  assert.equal('receipt' in result.context.works[0], false);
});

test('rejects a progress receipt belonging to another reader', async () => {
  const result = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [{ ...progress('work-a'), readerId: 'reader-2' }],
    evidence: [evidence('work-a')]
  });
  assert.equal(result.code, 'READER_MISMATCH');
});

test('rejects evidence beyond the matching work chapter', async () => {
  const result = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a', 4)],
    evidence: [evidence('work-a', 5)]
  });
  assert.equal(result.code, 'FUTURE_CHAPTER');
});

test('does not borrow progress from another work', async () => {
  const result = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a', 99)],
    evidence: [evidence('work-b', 4)]
  });
  assert.equal(result.code, 'SCOPE_MISMATCH');
});

test('rejects edition and manifest mismatches', async () => {
  const result = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a')],
    evidence: [{ ...evidence('work-a'), editionId: 'edition-2' }]
  });
  assert.equal(result.code, 'SCOPE_MISMATCH');
});

test('rejects duplicate work progress and duplicate evidence IDs', async () => {
  const duplicateWork = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a'), progress('work-a')],
    evidence: []
  });
  assert.equal(duplicateWork.code, 'INVALID_PROGRESS');
  const duplicateEvidence = await service().build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a')],
    evidence: [evidence('work-a', 5, 'same'), evidence('work-a', 6, 'same')]
  });
  assert.equal(duplicateEvidence.code, 'INVALID_EVIDENCE');
});

test('fails closed when any receipt verifier rejects', async () => {
  const svc = createReadingContextService({
    verifyReceipt: async (item) => item.workId === 'work-a',
    verifyEvidence: async () => true
  });
  const result = await svc.build({
    authenticatedReaderId: 'reader-1',
    progresses: [progress('work-a'), progress('work-b')],
    evidence: [evidence('work-a'), evidence('work-b')]
  });
  assert.equal(result.code, 'RECEIPT_REJECTED');
});

test('fails closed when evidence provenance is rejected', async () => {
  const svc = createReadingContextService({
    verifyReceipt: async () => true,
    verifyEvidence: async () => false
  });
  const result = await svc.build({
    authenticatedReaderId: 'reader-1', progresses: [progress('work-a')],
    evidence: [evidence('work-a')]
  });
  assert.equal(result.code, 'EVIDENCE_REJECTED');
});

test('fails closed when a trusted verifier throws', async () => {
  const svc = createReadingContextService({
    verifyReceipt: async () => { throw new Error('offline'); },
    verifyEvidence: async () => true
  });
  const result = await svc.build({
    authenticatedReaderId: 'reader-1', progresses: [progress('work-a')],
    evidence: [evidence('work-a')]
  });
  assert.equal(result.code, 'VERIFICATION_UNAVAILABLE');
});

test('detects mutation of caller-owned input during asynchronous verification', async () => {
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  const input = [progress('work-a')];
  const svc = createReadingContextService({
    verifyReceipt: async () => { await waiting; return true; },
    verifyEvidence: async () => true
  });
  const pending = svc.build({
    authenticatedReaderId: 'reader-1', progresses: input, evidence: [evidence('work-a')]
  });
  input[0].completedThroughChapter = 999;
  release();
  const result = await pending;
  assert.equal(result.code, 'INPUT_CHANGED');
});

test('rejects malformed, oversized and cyclic data', async () => {
  const cyclic = progress('work-a'); cyclic.self = cyclic;
  assert.equal((await service().build({
    authenticatedReaderId: 'reader-1', progresses: [cyclic], evidence: []
  })).code, 'INVALID_SNAPSHOT');
  assert.equal((await service().build({
    authenticatedReaderId: 'reader-1', progresses: [], evidence: []
  })).code, 'INVALID_REQUEST');
});
