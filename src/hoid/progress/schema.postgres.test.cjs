'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const schema = fs.readFileSync(path.join(__dirname, 'schema.postgres.sql'), 'utf8');

test('database constraints reject missing envelope identity fields', () => {
  assert.match(schema, /jsonb_typeof\(envelope -> 'payload'\) = 'object'/);
  assert.match(schema, /envelope #>> '\{payload,readerId\}' IS NOT NULL/);
  assert.match(schema, /envelope #>> '\{payload,readerId\}' = reader_id/);
});

test('database constraints reject missing or non-numeric envelope revisions', () => {
  assert.match(schema, /envelope #>> '\{payload,revision\}' IS NOT NULL/);
  assert.match(schema, /envelope #>> '\{payload,revision\}' ~ '\^\[0-9\]\+\$'/);
  assert.match(schema, /\)::NUMERIC = revision::NUMERIC/);
});
