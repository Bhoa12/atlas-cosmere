/**
 * Canonical reader-progress snapshot.
 * Metadata only: ordinals must come from a verified map for the exact edition.
 * This module does not infer chapter order or authorize evidence/spoilers.
 */
const FIELDS = [
  "workId",
  "editionId",
  "boundaryMapVersion",
  "progressRevision",
];

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function plainRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function createReaderProgressSnapshot(input) {
  try {
    if (!plainRecord(input)) return null;
    const output = Object.create(null);
    for (const field of FIELDS) {
      const value = ownData(input, field);
      if (typeof value !== "string" || value.trim().length === 0) return null;
      output[field] = value;
    }
    const boundaryOrdinal = ownData(input, "boundaryOrdinal");
    if (!Number.isSafeInteger(boundaryOrdinal) || boundaryOrdinal < 0) return null;
    output.boundaryOrdinal = boundaryOrdinal;
    return Object.freeze(output);
  } catch {
    // Hostile proxies and descriptor traps fail closed.
    return null;
  }
}
