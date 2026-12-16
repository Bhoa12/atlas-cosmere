import test from "node:test";
import assert from "node:assert/strict";
import { validateEpubArchiveInventory } from "./epub-archive-preflight.mjs";

const valid = () => ({ entries: [
  { path: "mimetype", compressedSize: 20, uncompressedSize: 20, method: 0, encrypted: false, symlink: false },
  { path: "META-INF/container.xml", compressedSize: 40, uncompressedSize: 80, method: 8, encrypted: false, symlink: false },
] });

test("accepts a bounded EPUB inventory and returns frozen metadata only", () => {
  const result = validateEpubArchiveInventory(valid());
  assert.equal(result.entryCount, 2);
  assert.equal(result.totalUncompressedBytes, 100);
  assert.equal(Object.isFrozen(result.entries[0]), true);
  assert.equal("text" in result.entries[0], false);
});

test("rejects traversal, absolute paths and backslashes", () => {
  for (const path of ["../secret", "/absolute", "C:/secret", "a\\b"]) {
    const input = valid(); input.entries[1].path = path;
    assert.throws(() => validateEpubArchiveInventory(input), /path/i);
  }
});

test("accepts explicit directory entries and rejects file/directory aliases", () => {
  const input = valid();
  input.entries.push({ path: "META-INF/", compressedSize: 0, uncompressedSize: 0, method: 0, encrypted: false, symlink: false });
  assert.equal(validateEpubArchiveInventory(input).entryCount, 3);
  const alias = valid();
  alias.entries.push({ path: "META-INF/container.xml/", compressedSize: 0, uncompressedSize: 0, method: 0, encrypted: false, symlink: false });
  assert.throws(() => validateEpubArchiveInventory(alias), /Duplicate/);
});

test("rejects duplicate paths case-insensitively", () => {
  const input = valid(); input.entries[1].path = "MIMETYPE";
  assert.throws(() => validateEpubArchiveInventory(input), /Duplicate/);
});

test("rejects encryption, symlinks and unsupported compression", () => {
  for (const change of [{ encrypted: true }, { symlink: true }, { method: 99 }]) {
    const input = valid(); Object.assign(input.entries[1], change);
    assert.throws(() => validateEpubArchiveInventory(input));
  }
});

test("rejects per-entry, total-size and compression-ratio bombs", () => {
  const huge = valid(); huge.entries[1].uncompressedSize = 70 * 1024 * 1024;
  assert.throws(() => validateEpubArchiveInventory(huge), /size limit/);
  const ratio = valid(); ratio.entries[1].uncompressedSize = 100000; ratio.entries[1].compressedSize = 1;
  assert.throws(() => validateEpubArchiveInventory(ratio), /ratio/);
});

test("rejects malformed mimetype placement or compression", () => {
  const input = valid(); input.entries.reverse();
  assert.throws(() => validateEpubArchiveInventory(input), /mimetype/);
  const compressed = valid(); compressed.entries[0].method = 8;
  assert.throws(() => validateEpubArchiveInventory(compressed), /mimetype/);
});

test("rejects accessors without invoking them", () => {
  const input = valid(); let called = false;
  Object.defineProperty(input.entries[1], "path", { enumerable: true, get() { called = true; return "x"; } });
  assert.throws(() => validateEpubArchiveInventory(input));
  assert.equal(called, false);
});
