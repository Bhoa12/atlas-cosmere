import test from "node:test";
import assert from "node:assert/strict";
import {
  BIBLIOGRAPHY_CATALOG,
  getBibliographyWork,
  listDeclaredWorks,
  validateBibliographyCatalog,
} from "./bibliography-catalog.mjs";

test("catalogue validates and contains the 24 declared works", () => {
  const result = validateBibliographyCatalog();
  assert.equal(result.valid, true);
  assert.equal(result.count, 24);
});

test("source bundles contain 17 Cosmere entries and 7 Roshar entries", () => {
  assert.equal(listDeclaredWorks("cosmere-epub").length, 17);
  assert.equal(listDeclaredWorks("roshar-epubs").length, 7);
});

test("lookup is stable and unknown work IDs return null", () => {
  assert.equal(getBibliographyWork("elantris")?.title, "Elantris");
  assert.equal(getBibliographyWork("not-a-work"), null);
});

test("catalogue explicitly does not claim private EPUB bytes are mounted", () => {
  for (const work of BIBLIOGRAPHY_CATALOG) {
    assert.equal(work.sourceAvailability, "declared_not_mounted");
    assert.equal(work.contentImported, false);
    assert.equal(work.chapterStructure, "unknown");
  }
});

test("duplicate canonical IDs are rejected", () => {
  const duplicate = [BIBLIOGRAPHY_CATALOG[0], BIBLIOGRAPHY_CATALOG[0]];
  assert.throws(() => validateBibliographyCatalog(duplicate), /duplicate work id/);
});

test("unknown source bundles and invented ingestion states are rejected", () => {
  assert.throws(
    () => validateBibliographyCatalog([{ ...BIBLIOGRAPHY_CATALOG[0], sourceBundle: "web" }]),
    /unknown source bundle/,
  );
  assert.throws(
    () => validateBibliographyCatalog([{ ...BIBLIOGRAPHY_CATALOG[0], contentImported: true }]),
    /must not claim inaccessible EPUB content/,
  );
});
