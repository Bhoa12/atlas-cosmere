'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeClaim } = require('./authorizeClaim.cjs');

const catalog = {
  mistborn: { status: 'verified', editions: [{ editionId: 'es-1', status: 'verified', unitCount: 40 }] },
  warbreaker: { status: 'verified', editions: [{ editionId: 'es-2', status: 'verified', unitCount: 30 }] }
};
const progress = {
  mistborn: { status: 'verified', editionId: 'es-1', unitOrdinal: 20 },
  warbreaker: { status: 'verified', editionId: 'es-2', unitOrdinal: 8 }
};
const claim = { dependencies: [
  { workId: 'mistborn', editionId: 'es-1', maxUnitOrdinal: 18 },
  { workId: 'warbreaker', editionId: 'es-2', maxUnitOrdinal: 7 }
] };

test('authorizes only when every work dependency is within verified progress', () => {
  assert.deepEqual(authorizeClaim(claim, progress, catalog), { allowed: true, code: 'AUTHORIZED' });
});
test('denies a dependency beyond progress in any one work', () => {
  const changed = structuredClone(claim);
  changed.dependencies[1].maxUnitOrdinal = 9;
  assert.equal(authorizeClaim(changed, progress, catalog).code, 'BEYOND_READER_PROGRESS');
});
test('denies missing progress instead of assuming unread or read', () => {
  const partial = { mistborn: progress.mistborn };
  assert.equal(authorizeClaim(claim, partial, catalog).code, 'PROGRESS_UNKNOWN_OR_STALE');
});
test('denies unverified editions and unknown works', () => {
  const changed = structuredClone(claim);
  changed.dependencies[0].editionId = 'unknown';
  assert.equal(authorizeClaim(changed, progress, catalog).code, 'UNKNOWN_OR_UNVERIFIED_EDITION');
});
test('denies empty or duplicated dependency sets', () => {
  assert.equal(authorizeClaim({ dependencies: [] }, progress, catalog).code, 'INVALID_DEPENDENCIES');
  const duplicated = { dependencies: [claim.dependencies[0], claim.dependencies[0]] };
  assert.equal(authorizeClaim(duplicated, progress, catalog).code, 'DUPLICATE_DEPENDENCY');
});
