'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSafePgInteger } = require('./postgresIntegerCodec.cjs');
test('parses exact PostgreSQL int8 decimal strings inside safe range', () => { assert.equal(parseSafePgInteger('0'), 0); assert.equal(parseSafePgInteger('9007199254740991'), Number.MAX_SAFE_INTEGER); });
test('accepts safe number and bigint inputs', () => { assert.equal(parseSafePgInteger(42), 42); assert.equal(parseSafePgInteger(42n), 42); });
test('rejects int8 values that Number would round', () => { assert.throws(() => parseSafePgInteger('9007199254740992'), RangeError); assert.throws(() => parseSafePgInteger(9007199254740992), RangeError); assert.throws(() => parseSafePgInteger(9007199254740992n), RangeError); });
test('rejects malformed, fractional, negative and non-finite inputs', () => { for (const value of ['01', '-1', '1.0', '1e3', '', NaN, Infinity, -1, null, {}]) assert.throws(() => parseSafePgInteger(value)); });
test('includes caller label in diagnostics', () => { assert.throws(() => parseSafePgInteger('9007199254740992', 'progress revision'), /progress revision/); });
