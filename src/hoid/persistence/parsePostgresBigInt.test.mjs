import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parsePostgresBigInt } = require('./parsePostgresBigInt.cjs');

test('parses canonical PostgreSQL int8 decimal strings exactly', () => {
  assert.equal(parsePostgresBigInt('0'), 0);
  assert.equal(parsePostgresBigInt('42'), 42);
  assert.equal(parsePostgresBigInt('-42'), -42);
  assert.equal(parsePostgresBigInt(String(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER);
  assert.equal(parsePostgresBigInt(String(Number.MIN_SAFE_INTEGER)), Number.MIN_SAFE_INTEGER);
});

test('accepts only safe integer number inputs', () => {
  assert.equal(parsePostgresBigInt(7), 7);
  assert.throws(() => parsePostgresBigInt(1.5), TypeError);
  assert.throws(() => parsePostgresBigInt(Number.MAX_SAFE_INTEGER + 1), TypeError);
  assert.throws(() => parsePostgresBigInt(Number.NaN), TypeError);
});

test('rejects int8 values that JavaScript cannot represent exactly', () => {
  assert.throws(() => parsePostgresBigInt('9007199254740992'), RangeError);
  assert.throws(() => parsePostgresBigInt('-9007199254740992'), RangeError);
  assert.throws(() => parsePostgresBigInt('9223372036854775807'), RangeError);
});

test('rejects non-canonical or non-decimal strings', () => {
  for (const value of ['', ' 1', '1 ', '+1', '01', '-0', '1.0', '1e3', '0x10']) {
    assert.throws(() => parsePostgresBigInt(value), TypeError, value);
  }
  assert.throws(() => parsePostgresBigInt(null), TypeError);
  assert.throws(() => parsePostgresBigInt(1n), TypeError);
});

test('includes the field name in diagnostics', () => {
  assert.throws(
    () => parsePostgresBigInt('9007199254740992', 'reading_revision'),
    /reading_revision/
  );
});
