/**
 * Convert PostgreSQL BIGINT/int8 values to the domain's safe integer type.
 *
 * node-postgres returns int8 as a decimal string by default. Never coerce an
 * arbitrary int8 with Number(value): values outside Number.MAX_SAFE_INTEGER
 * silently lose precision and can corrupt reading-unit/revision comparisons.
 */
'use strict';

const CANONICAL_INTEGER = /^(?:0|[1-9][0-9]*|-[1-9][0-9]*)$/;

function parsePostgresBigInt(value, fieldName = 'BIGINT') {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new TypeError(`${fieldName} must be a safe integer`);
    }
    return value;
  }

  if (typeof value !== 'string' || !CANONICAL_INTEGER.test(value)) {
    throw new TypeError(`${fieldName} must be a canonical decimal integer string`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new RangeError(`${fieldName} exceeds JavaScript's safe integer range`);
  }

  // Defend against any unexpected conversion/representation mismatch.
  if (String(parsed) !== value) {
    throw new RangeError(`${fieldName} cannot be represented exactly as a JavaScript number`);
  }

  return parsed;
}

module.exports = { parsePostgresBigInt };
