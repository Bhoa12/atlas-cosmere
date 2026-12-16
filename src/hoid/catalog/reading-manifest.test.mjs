import test from "node:test";
import assert from "node:assert/strict";
import { validateReadingManifest, authorizeReadingCursor } from "./reading-manifest.mjs";

const valid = () => ({
  workId: "mistborn-final-empire",
  editionId: "ebook-es-edition-a",
  revision: "toc-sha256-a1",
  units: [
    { unitId: "frontmatter", kind: "prologue", label: "Prólogo", ordinal: 1 },
    { unitId: "chapter-1", kind: "chapter", label: "Capítulo 1", ordinal: 2 },
    { unitId: "interlude-1", kind: "interlude", label: "Interludio 1", ordinal: 3 }
  ]
});

test("accepts ordered edition-specific metadata without narrative text", () => {
  const result = validateReadingManifest(valid());
  assert.equal(result.ok, true);
  assert.equal(result.value.units.length, 3);
  assert.ok(Object.isFrozen(result.value.units));
});

test("rejects duplicate unit identifiers and non-contiguous ordinals", () => {
  const duplicate = valid();
  duplicate.units[2].unitId = "chapter-1";
  assert.equal(validateReadingManifest(duplicate).code, "INVALID_MANIFEST_UNIT");
  const gap = valid();
  gap.units[1].ordinal = 9;
  assert.equal(validateReadingManifest(gap).code, "INVALID_MANIFEST_UNIT");
});

test("rejects sparse arrays and oversized manifests", () => {
  const sparse = valid();
  sparse.units = new Array(2);
  assert.equal(validateReadingManifest(sparse).code, "SPARSE_MANIFEST_UNITS");
  const huge = valid();
  huge.units = Array.from({ length: 2001 }, (_, i) => ({
    unitId: "u-" + i, kind: "chapter", label: "Chapter", ordinal: i + 1
  }));
  assert.equal(validateReadingManifest(huge).code, "INVALID_MANIFEST_UNITS");
});

test("rejects accessor properties without executing them", () => {
  let called = false;
  const input = valid();
  Object.defineProperty(input, "workId", { enumerable: true, get() { called = true; return "x"; } });
  assert.equal(validateReadingManifest(input).code, "INVALID_MANIFEST_RECORD");
  assert.equal(called, false);
});

test("authorizes cursor only for the exact work, edition and manifest revision", () => {
  const manifest = validateReadingManifest(valid());
  const result = authorizeReadingCursor(manifest, {
    workId: "mistborn-final-empire", editionId: "ebook-es-edition-a",
    manifestRevision: "toc-sha256-a1", unitId: "chapter-1"
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.authorizedThroughOrdinal, 2);
  const stale = authorizeReadingCursor(manifest, {
    workId: "mistborn-final-empire", editionId: "ebook-es-edition-a",
    manifestRevision: "old-toc", unitId: "chapter-1"
  });
  assert.equal(stale.code, "READING_CURSOR_MANIFEST_MISMATCH");
});

test("does not remap a cursor whose unit is absent from the edition", () => {
  const manifest = validateReadingManifest(valid());
  const result = authorizeReadingCursor(manifest, {
    workId: "mistborn-final-empire", editionId: "ebook-es-edition-a",
    manifestRevision: "toc-sha256-a1", unitId: "chapter-99"
  });
  assert.equal(result.code, "READING_CURSOR_UNIT_UNKNOWN");
});
