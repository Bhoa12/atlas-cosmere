'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeReadingScope, describeWorkRelations } = require('./readingScopeRegistry.cjs');

const grants = [{ workId: 'mistborn-1', editionId: 'edition-a', maxOrdinal: 8 }];

test('permits only the explicitly granted work and edition', () => {
  assert.deepEqual(authorizeReadingScope({
    workId: 'mistborn-1', editionId: 'edition-a', fromOrdinal: 2, toOrdinal: 8
  }, grants), { allowed: true, reason: 'explicit_grant' });
});

test('does not inherit permission through a cross-work relation', () => {
  const relations = [{ fromWorkId: 'mistborn-1', toWorkId: 'mistborn-2', kind: 'sequence' }];
  assert.equal(describeWorkRelations(relations).ok, true);
  assert.equal(authorizeReadingScope({
    workId: 'mistborn-2', editionId: 'edition-a', fromOrdinal: 0, toOrdinal: 1
  }, grants).reason, 'no_explicit_grant');
});

test('blocks intervals beyond the explicit boundary', () => {
  assert.equal(authorizeReadingScope({
    workId: 'mistborn-1', editionId: 'edition-a', fromOrdinal: 8, toOrdinal: 9
  }, grants).reason, 'beyond_granted_boundary');
});

test('blocks edition mismatch and malformed grants', () => {
  assert.equal(authorizeReadingScope({
    workId: 'mistborn-1', editionId: 'edition-b', fromOrdinal: 0, toOrdinal: 1
  }, grants).reason, 'no_explicit_grant');
  assert.equal(authorizeReadingScope({
    workId: 'mistborn-1', editionId: 'edition-a', fromOrdinal: 0, toOrdinal: 1
  }, [{ ...grants[0], extra: true }]).reason, 'invalid_grant_shape');
});

test('rejects malformed or duplicate relation metadata', () => {
  const relation = { fromWorkId: 'a', toWorkId: 'b', kind: 'related' };
  assert.equal(describeWorkRelations([relation, relation]).reason, 'duplicate_relation');
  assert.equal(describeWorkRelations([{}]).reason, 'invalid_relation');
});
