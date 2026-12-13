'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReadingRecommendationService } = require('./readingRecommendations.cjs');

const catalog = {
  verified: true, revision: 'catalog-v1',
  works: [
    { workId: 'a', title: 'Work A', recommendable: true, tags: ['mystery'] },
    { workId: 'b', title: 'Work B', recommendable: true, tags: ['politics'] },
    { workId: 'c', title: 'Work C', recommendable: true, tags: ['mystery'] }
  ],
  prerequisites: [{ workId: 'c', requiresWorkId: 'b' }]
};
function service(state = { readerId: 'reader-1', completedWorkIds: ['a'], inProgressWorkIds: [] },
  source = catalog) {
  return createReadingRecommendationService({
    verifyCatalog: async () => source,
    readReaderState: async () => state
  });
}

test('recommends only works whose reviewed prerequisites are complete', async () => {
  const result = await service().recommend({ authenticatedReaderId: 'reader-1' });
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.recommendations.map(x => x.workId), ['a','b'].filter(x => x !== 'a'));
  assert.ok(result.recommendations.every(x => x.workId !== 'c'));
});

test('excludes completed and in-progress works', async () => {
  const result = await service({ readerId:'reader-1', completedWorkIds:['a'], inProgressWorkIds:['b'] })
    .recommend({ authenticatedReaderId:'reader-1' });
  assert.deepEqual(result.recommendations, []);
});

test('ranks preference matches without overriding prerequisites', async () => {
  const result = await service({ readerId:'reader-1', completedWorkIds:[], inProgressWorkIds:[] })
    .recommend({ authenticatedReaderId:'reader-1', preferences:{ tags:['politics'] } });
  assert.equal(result.recommendations[0].workId, 'b');
  assert.ok(result.recommendations.every(x => x.workId !== 'c'));
});

test('rejects missing authenticated identity', async () => {
  assert.equal((await service().recommend({})).reason, 'MISSING_READER');
});

test('rejects reader-state identity mismatch', async () => {
  const result = await service({ readerId:'reader-2', completedWorkIds:[], inProgressWorkIds:[] })
    .recommend({ authenticatedReaderId:'reader-1' });
  assert.equal(result.reason, 'INVALID_READER_STATE');
});

test('abstains on unverified catalog', async () => {
  assert.equal((await service(undefined, { ...catalog, verified:false })
    .recommend({ authenticatedReaderId:'reader-1' })).reason, 'UNVERIFIED_CATALOG');
});

test('abstains on unknown prerequisite target', async () => {
  const bad = { ...catalog, prerequisites:[{ workId:'a', requiresWorkId:'missing' }] };
  assert.equal((await service(undefined, bad).recommend({ authenticatedReaderId:'reader-1' })).reason,
    'INVALID_PREREQUISITE_GRAPH');
});

test('abstains on cyclic prerequisite graph', async () => {
  const bad = { ...catalog, prerequisites:[
    { workId:'a', requiresWorkId:'b' }, { workId:'b', requiresWorkId:'a' }
  ]};
  assert.equal((await service(undefined, bad).recommend({ authenticatedReaderId:'reader-1' })).reason,
    'CYCLIC_PREREQUISITE_GRAPH');
});

test('abstains on duplicate works and ambiguous progress', async () => {
  const duplicate = { ...catalog, works:[...catalog.works, catalog.works[0]] };
  assert.equal((await service(undefined, duplicate).recommend({ authenticatedReaderId:'reader-1' })).reason,
    'INVALID_CATALOG_ENTRY');
  const ambiguous = { readerId:'reader-1', completedWorkIds:['a'], inProgressWorkIds:['a'] };
  assert.equal((await service(ambiguous).recommend({ authenticatedReaderId:'reader-1' })).reason,
    'AMBIGUOUS_READER_STATE');
});

test('bounds result count and input shape', async () => {
  assert.equal((await service().recommend({ authenticatedReaderId:'reader-1', limit:100 })).reason,
    'INVALID_LIMIT');
  const cyclic = {}; cyclic.self = cyclic;
  assert.equal((await service().recommend({ authenticatedReaderId:'reader-1', preferences:cyclic })).reason,
    'INVALID_PREFERENCES');
});

test('fails closed when trusted adapters fail', async () => {
  const broken = createReadingRecommendationService({
    verifyCatalog: async () => { throw new Error('offline'); },
    readReaderState: async () => ({ readerId:'reader-1', completedWorkIds:[], inProgressWorkIds:[] })
  });
  assert.equal((await broken.recommend({ authenticatedReaderId:'reader-1' })).reason,
    'TRUSTED_DEPENDENCY_FAILURE');
});
