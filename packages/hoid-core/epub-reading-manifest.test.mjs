import test from "node:test";
import assert from "node:assert/strict";
import { buildEpubReadingManifest } from "./epub-reading-manifest.mjs";

const valid = () => ({
  workId: "mistborn-final-empire",
  editionId: "edition-fixture-1",
  packageDocument: {
    metadata: { title: "Synthetic fixture", language: "es", identifier: "urn:test:fixture" },
    manifest: [
      { id: "nav", href: "nav.xhtml", mediaType: "application/xhtml+xml" },
      { id: "c1", href: "text/chapter-1.xhtml", mediaType: "application/xhtml+xml" },
      { id: "c2", href: "text/chapter-2.xhtml", mediaType: "application/xhtml+xml" }
    ],
    spine: ["nav", "c1", "c2"],
    navigation: [
      { label: "Capítulo 1", href: "text/chapter-1.xhtml", kind: "chapter" },
      { label: "Capítulo 2", href: "text/chapter-2.xhtml", kind: "chapter" }
    ]
  }
});

test("builds metadata-only units in spine order", () => {
  const result = buildEpubReadingManifest(valid());
  assert.equal(result.ok, true);
  assert.equal(result.manifest.readingUnits.length, 2);
  assert.equal(result.manifest.readingUnits[0].spineIndex, 1);
  assert.equal(result.manifest.storedFullText, false);
});

test("produces stable identifiers and revision", () => {
  const input = valid();
  assert.deepEqual(buildEpubReadingManifest(input), buildEpubReadingManifest(input));
});

test("rejects duplicate manifest identifiers", () => {
  const input = valid();
  input.packageDocument.manifest.push({ id: "c1", href: "other.xhtml" });
  assert.equal(buildEpubReadingManifest(input).code, "MANIFEST_ITEM_INVALID");
});

test("rejects spine references outside manifest", () => {
  const input = valid();
  input.packageDocument.spine.push("missing");
  assert.equal(buildEpubReadingManifest(input).code, "SPINE_REFERENCE_INVALID");
});

test("rejects traversal paths", () => {
  const input = valid();
  input.packageDocument.manifest[1].href = "../outside.xhtml";
  assert.equal(buildEpubReadingManifest(input).code, "UNSAFE_MANIFEST_HREF");
});

test("rejects navigation targets outside spine", () => {
  const input = valid();
  input.packageDocument.navigation[0].href = "text/not-in-spine.xhtml";
  assert.equal(buildEpubReadingManifest(input).code, "NAVIGATION_TARGET_NOT_IN_SPINE");
});

test("rejects incomplete edition identity", () => {
  const input = valid();
  input.editionId = "";
  assert.equal(buildEpubReadingManifest(input).code, "IDENTITY_REQUIRED");
});

test("does not accept an empty navigation document", () => {
  const input = valid();
  input.packageDocument.navigation = [];
  assert.equal(buildEpubReadingManifest(input).code, "NAVIGATION_EMPTY");
});
