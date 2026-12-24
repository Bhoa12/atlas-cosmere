/**
 * Static compatibility harness for Hoid contracts that currently live in
 * separate, unmerged pull requests. This is not a runtime adapter or pipeline.
 */
function readPlainRecord(value, code) {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error();
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new Error();
    const out = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") throw new Error();
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) throw new Error();
      out[key] = descriptor.value;
    }
    return out;
  } catch {
    throw new TypeError(code);
  }
}

function normalizeContract(input, role) {
  const record = readPlainRecord(input, "invalid_contract");
  if (Reflect.ownKeys(record).length !== 2 ||
      typeof record.id !== "string" || !record.id.trim() ||
      !record.fields || typeof record.fields !== "object" || Array.isArray(record.fields)) {
    throw new TypeError("invalid_contract");
  }
  const fields = readPlainRecord(record.fields, "invalid_contract_fields");
  if (Object.keys(fields).length === 0) throw new TypeError("invalid_contract_fields");
  for (const [name, type] of Object.entries(fields)) {
    if (!name.trim() || typeof type !== "string" || !type.trim()) {
      throw new TypeError("invalid_contract_fields");
    }
  }
  return Object.freeze({ id: record.id, role, fields: Object.freeze(fields) });
}

/**
 * Compare producer output fields with consumer input fields.
 * A compatible result proves shape compatibility only, not semantic safety.
 */
export function assessContractCompatibility({ producer, consumer }) {
  const source = normalizeContract(producer, "invalid_producer_contract");
  const target = normalizeContract(consumer, "invalid_consumer_contract");
  const missingFields = [];
  const typeMismatches = [];
  for (const [field, expectedType] of Object.entries(target.fields)) {
    if (!Object.hasOwn(source.fields, field)) missingFields.push(field);
    else if (source.fields[field] !== expectedType) {
      typeMismatches.push(Object.freeze({
        field, produced: source.fields[field], required: expectedType
      }));
    }
  }
  const compatible = missingFields.length === 0 && typeMismatches.length === 0;
  return Object.freeze({
    producerId: source.id,
    consumerId: target.id,
    compatible,
    missingFields: Object.freeze(missingFields.sort()),
    typeMismatches: Object.freeze(typeMismatches),
    reason: compatible ? "FIELD_SHAPE_COMPATIBLE" : "CONTRACT_COMPOSITION_BLOCKED"
  });
}
