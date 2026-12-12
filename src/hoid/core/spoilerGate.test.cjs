'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeDisclosure } = require('./spoilerGate.cjs');

test('authorizes a claim whose single-work frontier is reached', () => {
  assert.equal(authorizeDisclosure({
    readerProgress: { finalEmpire: 12 },
    requiredProgress: [{ workId: 'finalEmpire', throughChapter: 12 }]
  }).allowed, true);
});

test('blocks a claim requiring a later chapter', () => {
  const result = authorizeDisclosure({
    readerProgress: { finalEmpire: 11 },
    requiredProgress: [{ workId: 'finalEmpire', throughChapter: 12 }]
  });
  assert.equal(result.code, 'PROGRESS_INSUFFICIENT');
  assert.equal(result.unmet[0].readerChapter, 11);
});

test('requires every cross-work dependency to be reached', () => {
  const result = authorizeDisclosure({
    readerProgress: { finalEmpire: 35, wayOfKings: 4 },
    requiredProgress: [
      { workId: 'finalEmpire', throughChapter: 30 },
      { workId: 'wayOfKings', throughChapter: 5 }
    ]
  });
  assert.equal(result.allowed, false);
  assert.deepEqual(result.unmet.map(x => x.workId), ['wayOfKings']);
});

test('fails closed for missing progress, malformed requirements and duplicates', () => {
  assert.equal(authorizeDisclosure({ readerProgress: {}, requiredProgress: [{ workId: 'x', throughChapter: 1 }] }).allowed, false);
  assert.equal(authorizeDisclosure({ readerProgress: { x: 2 }, requiredProgress: [{ workId: 'x', throughChapter: -1 }] }).code, 'INVALID_DEPENDENCY');
  assert.equal(authorizeDisclosure({ readerProgress: { x: 2 }, requiredProgress: [{ workId: 'x', throughChapter: 1 }, { workId: 'x', throughChapter: 2 }] }).code, 'DUPLICATE_DEPENDENCY');
});

test('empty dependency list is safe and immutable', () => {
  const result = authorizeDisclosure({ readerProgress: {}, requiredProgress: [] });
  assert.equal(result.allowed, true);
  assert.equal(Object.isFrozen(result), true);
});
