'use strict';

const DEFAULTS = Object.freeze({
  maxEntries: 20000,
  maxEntryBytes: 64 * 1024 * 1024,
  maxTotalBytes: 512 * 1024 * 1024,
  maxCompressionRatio: 200,
});

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function safeArchivePath(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 1024) {
    fail('EPUB_PATH_INVALID', 'Archive path must be a non-empty bounded string');
  }
  if (name.includes('\0') || name.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(name) ||
      name.startsWith('/') || /^[a-z]:/i.test(name)) {
    fail('EPUB_PATH_UNSAFE', 'Absolute, URL-like, drive and backslash paths are forbidden');
  }
  const isDirectory = name.endsWith('/');
  const parts = (isDirectory ? name.slice(0, -1) : name).split('/');
  if (parts.some(part => part === '..' || part === '.' || part.length === 0)) {
    fail('EPUB_PATH_TRAVERSAL', 'Dot segments and empty path segments are forbidden');
  }
  return parts.join('/') + (isDirectory ? '/' : '');
}

function validateArchiveEntries(entries, limits = {}) {
  if (!Array.isArray(entries)) fail('EPUB_ENTRIES_INVALID', 'Entries must be an array');
  const policy = { ...DEFAULTS, ...limits };
  for (const key of Object.keys(DEFAULTS)) {
    if (!Number.isSafeInteger(policy[key]) || policy[key] <= 0) {
      fail('EPUB_LIMIT_INVALID', 'Invalid ingestion limit: ' + key);
    }
  }
  if (entries.length === 0 || entries.length > policy.maxEntries) {
    fail('EPUB_ENTRY_COUNT', 'Archive entry count is outside configured bounds');
  }
  const seen = new Set();
  let total = 0;
  const accepted = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      fail('EPUB_ENTRY_INVALID', 'Malformed archive entry');
    }
    const path = safeArchivePath(entry.name);
    const folded = path.normalize('NFC').toLocaleLowerCase('en-US');
    if (seen.has(folded)) fail('EPUB_DUPLICATE_PATH', 'Duplicate or case-colliding archive path');
    seen.add(folded);
    if (entry.symlink === true || entry.encrypted === true) {
      fail('EPUB_ENTRY_UNSUPPORTED', 'Symlinks and encrypted entries are not accepted');
    }
    const { compressedBytes, uncompressedBytes } = entry;
    if (!Number.isSafeInteger(compressedBytes) || compressedBytes < 0 ||
        !Number.isSafeInteger(uncompressedBytes) || uncompressedBytes < 0) {
      fail('EPUB_SIZE_INVALID', 'Entry sizes must be non-negative safe integers');
    }
    if (uncompressedBytes > policy.maxEntryBytes) {
      fail('EPUB_ENTRY_TOO_LARGE', 'An archive entry exceeds the per-entry limit');
    }
    total += uncompressedBytes;
    if (!Number.isSafeInteger(total) || total > policy.maxTotalBytes) {
      fail('EPUB_TOTAL_TOO_LARGE', 'Archive exceeds the total expanded-size limit');
    }
    const ratio = uncompressedBytes === 0 ? 1 :
      (compressedBytes === 0 ? Infinity : uncompressedBytes / compressedBytes);
    if (ratio > policy.maxCompressionRatio) {
      fail('EPUB_COMPRESSION_RATIO', 'Entry exceeds the compression-ratio limit');
    }
    accepted.push(Object.freeze({ path, compressedBytes, uncompressedBytes }));
  }
  return Object.freeze({
    entries: Object.freeze(accepted),
    totalUncompressedBytes: total,
    policy: Object.freeze({ ...policy }),
  });
}

module.exports = { DEFAULTS, safeArchivePath, validateArchiveEntries };
