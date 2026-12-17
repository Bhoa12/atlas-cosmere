const DEFAULT_LIMITS = Object.freeze({
  maxEntries: 12000,
  maxEntryBytes: 64 * 1024 * 1024,
  maxTotalBytes: 512 * 1024 * 1024,
  maxCompressionRatio: 200,
});
const LIMIT_KEYS = Object.freeze(Object.keys(DEFAULT_LIMITS));
const INVENTORY_KEYS = Object.freeze(["entries"]);
const ENTRY_KEYS = Object.freeze(["path", "compressedSize", "uncompressedSize", "method", "encrypted", "symlink"]);

function assertPlainDataRecord(value, label, allowedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(\`\${label} must be a plain record\`);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new TypeError(\`\${label} must be a plain record\`);
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))) {
    throw new TypeError(\`\${label} contains unsupported fields\`);
  }
  for (const key of allowedKeys) {
    if (!keys.includes(key)) continue;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError(\`\${label} field must be an enumerable data property: \${key}\`);
    }
  }
}

function ownData(object, key) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
    throw new TypeError(\`Invalid archive metadata field: \${key}\`);
  }
  return descriptor.value;
}

function safePath(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 1024) return false;
  if (value.includes("\\") || value.startsWith("/") || /^[A-Za-z]:/.test(value)) return false;
  const canonical = value.endsWith("/") ? value.slice(0, -1) : value;
  if (!canonical) return false;
  return canonical.split("/").every((part, index) =>
    part.length > 0 && part !== "." && part !== ".." &&
    !/[\u0000-\u001f\u007f]/u.test(part) &&
    !(index === 0 && part.includes(":"))
  );
}

function readLimits(overrides) {
  assertPlainDataRecord(overrides, "Archive limits", LIMIT_KEYS);
  const result = {};
  for (const key of LIMIT_KEYS) {
    const descriptor = Object.getOwnPropertyDescriptor(overrides, key);
    result[key] = descriptor ? descriptor.value : DEFAULT_LIMITS[key];
    if (!Number.isSafeInteger(result[key]) || result[key] <= 0) throw new TypeError(\`Invalid limit: \${key}\`);
  }
  return result;
}

/**
 * Validates metadata emitted by a trusted ZIP central-directory parser.
 * This is a policy gate, not a ZIP parser or sandbox. Inputs must be JSON-derived
 * records; arbitrary Proxy objects are outside the trust boundary.
 */
export function validateEpubArchiveInventory(input, overrides = {}) {
  assertPlainDataRecord(input, "Archive inventory", INVENTORY_KEYS);
  const entries = ownData(input, "entries");
  if (!Array.isArray(entries) || entries.length === 0) throw new TypeError("Archive entries are required");
  const limits = readLimits(overrides);
  if (entries.length > limits.maxEntries) throw new RangeError("EPUB archive entry limit exceeded");

  let total = 0;
  const seen = new Set();
  const normalized = [];
  for (const entry of entries) {
    assertPlainDataRecord(entry, "ZIP entry", ENTRY_KEYS);
    const path = ownData(entry, "path");
    const compressedSize = ownData(entry, "compressedSize");
    const uncompressedSize = ownData(entry, "uncompressedSize");
    const method = ownData(entry, "method");
    const encrypted = ownData(entry, "encrypted");
    const symlink = ownData(entry, "symlink");
    if (!safePath(path)) throw new TypeError("Unsafe ZIP entry path");
    const isDirectory = path.endsWith("/");
    const canonicalPath = isDirectory ? path.slice(0, -1) : path;
    const foldedPath = canonicalPath.normalize("NFC").toLowerCase();
    if (seen.has(foldedPath)) throw new TypeError("Duplicate ZIP entry path");
    seen.add(foldedPath);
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
    if (isDirectory && (compressedSize !== 0 || uncompressedSize !== 0)) {
      throw new TypeError("ZIP directory entries must be empty");
    }
    total += uncompressedSize;
    if (!Number.isSafeInteger(total) || total > limits.maxTotalBytes) {
      throw new RangeError("EPUB total uncompressed size limit exceeded");
    }
    normalized.push(Object.freeze({ path, compressedSize, uncompressedSize, method }));
  }

  // A regular file cannot also be used as a parent directory, regardless of ZIP entry order.
  const filePaths = new Set(normalized.filter(entry => !entry.path.endsWith("/"))
    .map(entry => entry.path.normalize("NFC").toLowerCase()));
  for (const filePath of filePaths) {
    const segments = filePath.split("/");
    for (let i = 1; i < segments.length; i++) {
      if (filePaths.has(segments.slice(0, i).join("/"))) {
        throw new TypeError("ZIP file/directory path collision");
      }
    }
  }

  const first = normalized[0];
  if (first.path !== "mimetype" || first.method !== 0 ||
      first.compressedSize !== first.uncompressedSize || first.uncompressedSize !== 20) {
    throw new TypeError("EPUB mimetype entry must be first, stored, and exactly 20 bytes");
  }
  return Object.freeze({
    entryCount: normalized.length,
    totalUncompressedBytes: total,
    entries: Object.freeze(normalized),
  });
}

export { DEFAULT_LIMITS as EPUB_ARCHIVE_DEFAULT_LIMITS };
