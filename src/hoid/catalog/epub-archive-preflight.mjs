const DEFAULT_LIMITS = Object.freeze({
  maxEntries: 12000,
  maxEntryBytes: 64 * 1024 * 1024,
  maxTotalBytes: 512 * 1024 * 1024,
  maxCompressionRatio: 200,
});

function ownData(object, key) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) {
    throw new TypeError(`Invalid archive metadata field: ${key}`);
  }
  return descriptor.value;
}

function safePath(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 1024) return false;
  if (value.includes("\\") || value.startsWith("/") || /^[A-Za-z]:/.test(value)) return false;
  const canonical = value.endsWith("/") ? value.slice(0, -1) : value;
  if (!canonical) return false;
  const segments = canonical.split("/");
  return segments.every((part, index) =>
    part.length > 0 && part !== "." && part !== ".." &&
    !/[\u0000-\u001f\u007f]/.test(part) &&
    !(index === 0 && part.includes(":"))
  );
}

/**
 * Validates metadata emitted by a ZIP central-directory parser.
 * This is a policy gate, not a ZIP parser or sandbox.
 */
export function validateEpubArchiveInventory(input, overrides = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Archive inventory must be a plain record");
  }
  if (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null) {
    throw new TypeError("Archive inventory must be a plain record");
  }
  const entries = ownData(input, "entries");
  if (!Array.isArray(entries) || entries.length === 0) throw new TypeError("Archive entries are required");

  const limits = { ...DEFAULT_LIMITS, ...overrides };
  for (const [key, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new TypeError(`Invalid limit: ${key}`);
  }
  if (entries.length > limits.maxEntries) throw new RangeError("EPUB archive entry limit exceeded");

  let total = 0;
  const seen = new Set();
  const normalized = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new TypeError("Invalid ZIP entry record");
    const path = ownData(entry, "path");
    const compressedSize = ownData(entry, "compressedSize");
    const uncompressedSize = ownData(entry, "uncompressedSize");
    const method = ownData(entry, "method");
    const encrypted = ownData(entry, "encrypted");
    const symlink = ownData(entry, "symlink");
    if (!safePath(path)) throw new TypeError("Unsafe ZIP entry path");
    const canonicalPath = path.endsWith("/") ? path.slice(0, -1) : path;
    if (seen.has(canonicalPath.toLowerCase())) throw new TypeError("Duplicate ZIP entry path");
    seen.add(canonicalPath.toLowerCase());
    if (![compressedSize, uncompressedSize].every(Number.isSafeInteger) ||
        compressedSize < 0 || uncompressedSize < 0) throw new TypeError("Invalid ZIP entry sizes");
    if (uncompressedSize > limits.maxEntryBytes) throw new RangeError("EPUB entry size limit exceeded");
    if (![0, 8].includes(method)) throw new TypeError("Unsupported ZIP compression method");
    if (encrypted !== false) throw new TypeError("Encrypted ZIP entries are not accepted");
    if (symlink !== false) throw new TypeError("ZIP symbolic links are not accepted");
    if (uncompressedSize > 0 && compressedSize === 0) throw new RangeError("Invalid compression size");
    if (compressedSize > 0 && uncompressedSize / compressedSize > limits.maxCompressionRatio) {
      throw new RangeError("EPUB compression ratio limit exceeded");
    }
    total += uncompressedSize;
    if (!Number.isSafeInteger(total) || total > limits.maxTotalBytes) {
      throw new RangeError("EPUB total uncompressed size limit exceeded");
    }
    normalized.push(Object.freeze({ path, compressedSize, uncompressedSize, method }));
  }

  const first = normalized[0];
  if (first.path !== "mimetype" || first.method !== 0 ||
      first.compressedSize !== first.uncompressedSize ||
      first.uncompressedSize !== 20) {
    throw new TypeError("EPUB mimetype entry must be first and stored without compression");
  }
  return Object.freeze({
    entryCount: normalized.length,
    totalUncompressedBytes: total,
    entries: Object.freeze(normalized),
  });
}

export { DEFAULT_LIMITS as EPUB_ARCHIVE_DEFAULT_LIMITS };
