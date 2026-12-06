import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const catalogUrl = new URL("../../src/hoid/catalog/private-source-catalog.json", import.meta.url);
const catalog = JSON.parse(await readFile(catalogUrl, "utf8"));

test("catalog has unique stable work IDs", () => {
  const ids = catalog.works.map((work) => work.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => typeof id === "string" && id.trim().length > 0));
});

test("catalog preserves the supplied bibliography counts", () => {
  assert.equal(catalog.works.filter((work) => work.collection === "cosmere.epub").length, 17);
  assert.equal(catalog.works.filter((work) => work.collection === "roshar-epubs").length, 7);
});

test("unverified Roshar titles remain unresolved", () => {
  const unresolved = catalog.works.filter((work) => work.metadataStatus === "title-unverified");
  assert.equal(unresolved.length, 5);
  assert.ok(unresolved.every((work) => work.title === null));
  assert.deepEqual(unresolved.map((work) => work.sequenceOrdinal), [1, 2, 3, 4, 5]);
});

test("all entries have explicit metadata provenance status", () => {
  assert.ok(catalog.works.every((work) =>
    ["index-reported", "title-unverified"].includes(work.metadataStatus)
  ));
  assert.ok(catalog.works.every((work) => typeof work.collection === "string" && work.collection.length > 0));
});

test("catalog policy forbids text ingestion and inferred spoiler/order claims", () => {
  assert.equal(catalog.policy.noFullTextStored, true);
  assert.equal(catalog.policy.noSpoilerDependenciesInferred, true);
  assert.equal(catalog.policy.unresolvedTitlesMustRemainNull, true);
  assert.equal(catalog.policy.readingOrderMustComeFromVerifiedManifest, true);
});
