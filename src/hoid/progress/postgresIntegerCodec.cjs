'use strict';

function parseSafePgInteger(value, label = 'PostgreSQL integer') {
  let parsed;
  if (typeof value === 'bigint') parsed = value;
  else if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new RangeError(label + ' is outside JavaScript safe integer range');
    parsed = BigInt(value);
  } else if (typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value)) parsed = BigInt(value);
  else throw new TypeError(label + ' must be a non-negative integer');
  if (parsed < 0n || parsed > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError(label + ' is outside JavaScript safe integer range');
  return Number(parsed);
}
module.exports = { parseSafePgInteger };
