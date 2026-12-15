'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSafePgInteger } = require('./postgresIntegerCodec.cjs');

test('decodes PostgreSQL int8 decimal strings exactly', () => {
  assert.equal(parseSafePgInteger('9007199254740991'), Number.MAX_SAFE_INTEGER);
  assert.equal(parseSafePgInteger('0'), 0);
});
test('accepts safe bigint and number values', () => {
  assert.equal(parseSafePgInteger(12n), 12);
  assert.equal(parseSafePgInteger(12), 12);
});
test('rejects int8 values outside the JavaScript safe range', () => {
  assert.throws(() => parseSafePgInteger('9007199254740992'), RangeError);
  assert.throws(() => parseSafePgInteger(9007199254740992n), RangeError);
});
test('rejects negative, fractional and malformed values', () => {
  for (const value of ['-1', '01', '1.2', '', 1.2, -1n, null]) {
    assert.throws(() => parseSafePgInteger(value));
  }
});
