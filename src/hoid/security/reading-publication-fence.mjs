const REQUIRED = ["readerId", "bookId", "editionId", "manifestDigest", "progressRevision", "chapterOrdinal"];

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
  if (REQUIRED.some(key => typeof value[key] !== "string" || value[key].length === 0)) {
    if (!Number.isSafeInteger(value.progressRevision) || value.progressRevision < 0 ||
        !Number.isSafeInteger(value.chapterOrdinal) || value.chapterOrdinal < 0) {
      throw new TypeError("invalid_snapshot");
    }
  }
  if (typeof value.readerId !== "string" || !value.readerId ||
      typeof value.bookId !== "string" || !value.bookId ||
      typeof value.editionId !== "string" || !value.editionId ||
      typeof value.manifestDigest !== "string" || !value.manifestDigest ||
      !Number.isSafeInteger(value.progressRevision) || value.progressRevision < 0 ||
      !Number.isSafeInteger(value.chapterOrdinal) || value.chapterOrdinal < 0) {
    throw new TypeError("invalid_snapshot");
  }
  return value;
}

function sameFence(a, b) {
  return REQUIRED.every(key => a[key] === b[key]);
}

/**
 * Capture the exact reading state used to authorize retrieval and generation.
 * This is a consistency fence, not a substitute for server-side authorization.
 */
export function captureReadingFence(snapshot) {
  const normalized = normalizeSnapshot(snapshot);
  return Object.freeze({ ...normalized });
}

/**
 * Re-check the fence immediately before publication. Any progress, edition,
 * manifest, reader, or chapter change fails closed without exposing content.
 */
export function checkPublicationFence(captured, current) {
  try {
    const expected = normalizeSnapshot(captured);
    const actual = normalizeSnapshot(current);
    if (!sameFence(expected, actual)) return Object.freeze({ allowed: false, code: "reading_state_changed" });
    return Object.freeze({ allowed: true, code: "reading_state_unchanged" });
  } catch {
    return Object.freeze({ allowed: false, code: "invalid_reading_state" });
  }
}
