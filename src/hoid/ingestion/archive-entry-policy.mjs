const LIMITS = Object.freeze({
  maxEntries: 20_000,
  maxTotalUncompressedBytes: 256 * 1024 * 1024,
  maxEntryUncompressedBytes: 32 * 1024 * 1024,
  maxCompressionRatio: 200
});

function plainRecord(value, allowedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  return Object.keys(descriptors).every((key) =>
    allowedKeys.includes(key) && Object.hasOwn(descriptors[key], "value") &&
    descriptors[key].get === undefined && descriptors[key].set === undefined
  );
}

function validPath(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 1024 ||
      value.includes("\\") || value.includes("\0") || value.startsWith("/") ||
      /^[a-zA-Z]:/.test(value) || value.startsWith("//")) return false;
  const path = value.endsWith("/") ? value.slice(0, -1) : value;
  if (!path) return false;
  return path.split("/").every((part) =>
    part.length > 0 && part !== "." && part !== ".." &&
    !/%(?:2e|2f|5c)/i.test(part)
  );
}

/**
 * Validate central-directory metadata before any ZIP member is decompressed.
 * The ZIP implementation remains an injected provider-neutral port.
 */
export function validateArchiveEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0 ||
      entries.length > LIMITS.maxEntries) {
    return Object.freeze({ valid: false, code: "ARCHIVE_ENTRY_COUNT_LIMIT" });
  }

  const paths = new Set();
  let totalUncompressed = 0;
  const accepted = [];

  for (const entry of entries) {
    if (!plainRecord(entry, ["path", "compressedSize", "uncompressedSize", "unixMode"]) ||
        !validPath(entry.path) ||
        !Number.isSafeInteger(entry.compressedSize) || entry.compressedSize < 0 ||
        !Number.isSafeInteger(entry.uncompressedSize) || entry.uncompressedSize < 0 ||
        (entry.unixMode !== undefined &&
          (!Number.isInteger(entry.unixMode) || entry.unixMode < 0))) {
      return Object.freeze({ valid: false, code: "INVALID_ARCHIVE_ENTRY" });
    }

    // Reject symbolic links and other non-regular filesystem objects.
    if (entry.unixMode !== undefined) {
      const fileType = entry.unixMode & 0o170000;
      if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000) {
        return Object.freeze({ valid: false, code: "UNSAFE_ARCHIVE_ENTRY_TYPE" });
      }
    }

    const normalized = entry.path.endsWith("/") ? entry.path.slice(0, -1) : entry.path;
    if (paths.has(normalized)) {
      return Object.freeze({ valid: false, code: "DUPLICATE_ARCHIVE_PATH" });
    }
    paths.add(normalized);

    if (entry.uncompressedSize > LIMITS.maxEntryUncompressedBytes) {
      return Object.freeze({ valid: false, code: "ARCHIVE_ENTRY_SIZE_LIMIT" });
    }
    totalUncompressed += entry.uncompressedSize;
    if (!Number.isSafeInteger(totalUncompressed) ||
        totalUncompressed > LIMITS.maxTotalUncompressedBytes) {
      return Object.freeze({ valid: false, code: "ARCHIVE_TOTAL_SIZE_LIMIT" });
    }
    if (entry.uncompressedSize > 0 &&
        (entry.compressedSize === 0 ||
         entry.uncompressedSize / entry.compressedSize > LIMITS.maxCompressionRatio)) {
      return Object.freeze({ valid: false, code: "ARCHIVE_COMPRESSION_RATIO_LIMIT" });
    }

    accepted.push(Object.freeze({
      path: normalized,
      compressedSize: entry.compressedSize,
      uncompressedSize: entry.uncompressedSize
    }));
  }

  return Object.freeze({
    valid: true,
    entries: Object.freeze(accepted),
    totalUncompressedBytes: totalUncompressed
  });
}

export const ARCHIVE_ENTRY_LIMITS = LIMITS;
