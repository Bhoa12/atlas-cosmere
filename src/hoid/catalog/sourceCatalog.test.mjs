import test from "node:test";
import assert from "node:assert/strict";
import {
  sourceCatalog,
  sourceBundles,
  getCatalogEntry,
  getSourceBundle,
  isEvidenceReady
} from "./sourceCatalog.mjs";

test("contains the 17 titles declared for cosmere.epub", () => {
  const entries = sourceCatalog.filter(item => item.sourceId === "cosmere-epub");
  assert.equal(entries.length, 17);
  assert.equal(getSourceBundle("cosmere-epub").declaredWorkCount, 17);
});

test("records the two named Roshar works without inventing the other five titles", () => {
  const bundle = getSourceBundle("roshar-epub-bundle");
  assert.equal(bundle.declaredWorkCount, 7);
  assert.equal(bundle.unresolvedTitleCount, 5);
  assert.deepEqual(bundle.namedWorks, ["Danzante del Filo", "Esquirla del amanecer"]);
});

test("uses unique stable identifiers", () => {
  const ids = sourceCatalog.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("does not claim EPUB content or chapter maps have been ingested", () => {
  assert.ok(sourceBundles.every(bundle => bundle.contentStatus === "not-ingested"));
  assert.ok(sourceCatalog.every(item => item.contentStatus === "not-ingested"));
  assert.ok(sourceCatalog.every(item => item.chapterMapStatus === "unverified"));
});

test("catalog membership alone never authorizes evidence", () => {
  for (const entry of sourceCatalog) assert.equal(isEvidenceReady(entry), false);
});

test("unknown identifiers fail closed", () => {
  assert.equal(getCatalogEntry("not-a-work"), null);
  assert.equal(getSourceBundle("not-a-source"), null);
  assert.equal(isEvidenceReady(null), false);
});

test("catalog entries are immutable", () => {
  assert.ok(Object.isFrozen(sourceCatalog));
  assert.ok(sourceCatalog.every(Object.isFrozen));
});
