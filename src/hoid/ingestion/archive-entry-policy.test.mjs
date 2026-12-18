import test from "node:test";
import assert from "node:assert/strict";
import {
  ARCHIVE_ENTRY_LIMITS,
  validateArchiveEntries
} from "./archive-entry-policy.mjs";

const entry = (path, overrides = {}) => ({
  path,
  compressedSize: 100,
  uncompressedSize: 1000,
  ...overrides
});

test("accepts a bounded archive and returns frozen metadata only", () => {
  const result = validateArchiveEntries([
    entry("META-INF/container.xml"),
    entry("OPS/package.opf")
  ]);
  assert.equal(result.valid, true);
  assert.equal(result.entries.length, 2);
  assert.equal(Object.isFrozen(result.entries), true);
  assert.equal("bytes" in result.entries[0], false);
});

test("rejects traversal, absolute, drive and backslash paths", () => {
  for (const path of ["../secret", "OPS/../../secret", "/etc/passwd",
    "C:/secret", "OPS\\secret", "%2e%2e/secret"]) {
    assert.equal(validateArchiveEntries([entry(path)]).valid, false, path);
  }
});

test("rejects duplicate normalized paths", () => {
  const result = validateArchiveEntries([
    entry("OPS/chapter.xhtml"),
    entry("OPS/chapter.xhtml/")
  ]);
  assert.equal(result.code, "DUPLICATE_ARCHIVE_PATH");
});

test("rejects symbolic links and special filesystem objects", () => {
  assert.equal(validateArchiveEntries([
    entry("OPS/link", { unixMode: 0o120777 })
  ]).code, "UNSAFE_ARCHIVE_ENTRY_TYPE");
});

test("enforces entry, aggregate and compression-ratio limits", () => {
  assert.equal(validateArchiveEntries([
    entry("large.bin", { uncompressedSize: ARCHIVE_ENTRY_LIMITS.maxEntryUncompressedBytes + 1 })
  ]).code, "ARCHIVE_ENTRY_SIZE_LIMIT");

  // Keep each entry below the per-entry ceiling while exceeding the archive total.
  const aggregateEntries = Array.from({ length: 9 }, (_, index) =>
    entry(`part-${index}.bin`, {
      compressedSize: 30 * 1024 * 1024,
      uncompressedSize: 30 * 1024 * 1024
    })
  );
  assert.equal(validateArchiveEntries(aggregateEntries).code, "ARCHIVE_TOTAL_SIZE_LIMIT");

  assert.equal(validateArchiveEntries([
    entry("bomb.bin", { compressedSize: 1, uncompressedSize: 201 })
  ]).code, "ARCHIVE_COMPRESSION_RATIO_LIMIT");
});

test("rejects accessor-backed and malformed metadata without invoking getters", () => {
  let invoked = false;
  const malicious = { compressedSize: 1, uncompressedSize: 1 };
  Object.defineProperty(malicious, "path", {
    enumerable: true,
    get() { invoked = true; return "safe.txt"; }
  });
  assert.equal(validateArchiveEntries([malicious]).code, "INVALID_ARCHIVE_ENTRY");
  assert.equal(invoked, false);
});
