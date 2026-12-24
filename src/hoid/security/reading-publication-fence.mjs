const REQUIRED = [
  "readerId",
  "bookId",
  "editionId",
  "manifestDigest",
  "progressRevision",
  "chapterOrdinal",
  "authorizationRevision",
  "sourceCatalogRevision",
  "evidenceSetDigest"
];

function readOwnData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new TypeError("invalid_snapshot");
  return descriptor.value;
}

function normalizeSnapshot(input) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) throw new TypeError("invalid_snapshot");
  if (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null) throw new TypeError("invalid_snapshot");
  const value = Object.create(null);
  for (const key of REQUIRED) value[key] = readOwnData(input, key);

  for (const key of ["readerId", "bookId", "editionId", "manifestDigest", "evidenceSetDigest"]) {
    if (typeof value[key] !== "string" || value[key].length === 0) throw new TypeError("invalid_snapshot");
  }
  for (const key of ["progressRevision", "chapterOrdinal", "authorizationRevision", "sourceCatalogRevision"]) {
    if (!Number.isSafeInteger(value[key]) || value[key] < 0) throw new TypeError("invalid_snapshot");
  }
  return value;
}

function sameFence(a, b) {
  return REQUIRED.every(key => a[key] === b[key]);
}

/**
 * Capture the exact reader, edition, progress, policy, catalogue and evidence
 * state used to authorize retrieval and generation.
 */
export function captureReadingFence(snapshot) {
  const normalized = normalizeSnapshot(snapshot);
  return Object.freeze({ ...normalized });
}

/**
 * Re-check all authorization inputs immediately before publication.
 * A changed policy, source catalogue, or evidence set fails closed just like
 * a changed reading position.
 */
export function checkPublicationFence(captured, current) {
  try {
    const expected = normalizeSnapshot(captured);
    const actual = normalizeSnapshot(current);
    if (!sameFence(expected, actual)) return Object.freeze({ allowed: false, code: "publication_context_changed" });
    return Object.freeze({ allowed: true, code: "publication_context_unchanged" });
  } catch {
    return Object.freeze({ allowed: false, code: "invalid_reading_state" });
  }
}
