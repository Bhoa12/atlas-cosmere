'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReadingContext } = require('./readingContextPolicy.cjs');

const valid = () => ({
  revision: 4,
  progress: [{
    workId: 'work-a',
    editionId: 'edition-a',
    manifestRevision: 'manifest-a-v1',
    chapter: 0
  }]
});

test('accepts a fully identified work at chapter zero', () => {
  assert.equal(validateReadingContext(valid()).revision, 4);
});

test('rejects duplicate work entries rather than merging their progress', () => {
  const context = valid();
  context.progress.push({ ...context.progress[0], chapter: 12 });
  assert.throws(() => validateReadingContext(context), /only once/);
});

test('requires edition and manifest identity for every work', () => {
  const context = valid();
  delete context.progress[0].editionId;
  assert.throws(() => validateReadingContext(context), /invalid shape/);
});

test('rejects negative, fractional, and unsafe chapter ordinals', () => {
  for (const chapter of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const context = valid();
    context.progress[0].chapter = chapter;
    assert.throws(() => validateReadingContext(context), /chapter/);
  }
});

test('rejects empty or oversized identifiers', () => {
  for (const workId of ['', 'x'.repeat(257)]) {
    const context = valid();
    context.progress[0].workId = workId;
    assert.throws(() => validateReadingContext(context), /workId/);
  }
});

test('rejects unrecognized fields instead of silently accepting ambiguous progress', () => {
  const context = valid();
  context.progress[0].chapterTitle = 'untrusted title';
  assert.throws(() => validateReadingContext(context), /invalid shape/);
});

test('rejects invalid global progress revisions', () => {
  for (const revision of [-1, 1.2, Number.MAX_SAFE_INTEGER + 1]) {
    const context = valid();
    context.revision = revision;
    assert.throws(() => validateReadingContext(context), /revision/);
  }
});
