import test from "node:test";
import assert from "node:assert/strict";
import { validatePrivateSourceCatalog, listDeclaredSources } from "./private-source-catalog.mjs";

const valid = {
  catalogId: "private-cosmere-inventory",
  revision: "inventory-v1",
  sources: [
    { sourceId: "mistborn-final-empire", collectionId: "cosmere-epub", title: "El Imperio Final", titleStatus: "verified", format: "epub", ingestionStatus: "declared", contentAvailable: false },
    { sourceId: "roshar-main-01", collectionId: "roshar-epub", title: null, titleStatus: "unverified", format: "epub", ingestionStatus: "declared", contentAvailable: false }
  ]
};

test("accepts metadata-only verified and explicitly unverified titles", () => {
  const result = validatePrivateSourceCatalog(valid);
  assert.equal(result.ok, true);
  assert.equal(result.value.sources.length, 2);
});

test("rejects narrative content and undeclared fields", () => {
  assert.equal(validatePrivateSourceCatalog({ ...valid, sources: [
    { ...valid.sources[0], excerpt: "protected text" }
  ] }).code, "INVALID_SOURCE_ENTRY");
});

test("rejects claims that source bytes are available or ingested", () => {
  assert.equal(validatePrivateSourceCatalog({ ...valid, sources: [
    { ...valid.sources[0], contentAvailable: true }
  ] }).code, "INVALID_SOURCE_ENTRY");
});

test("rejects duplicate source identifiers", () => {
  assert.equal(validatePrivateSourceCatalog({ ...valid, sources: [valid.sources[0], valid.sources[0]] }).code, "INVALID_SOURCE_ENTRY");
});

test("rejects sparse arrays", () => {
  const sources = new Array(1);
  assert.equal(validatePrivateSourceCatalog({ ...valid, sources }).code, "SPARSE_SOURCE_LIST");
});

test("filters only a validated catalog by collection", () => {
  const result = listDeclaredSources(validatePrivateSourceCatalog(valid), "roshar-epub");
  assert.equal(result.ok, true);
  assert.equal(result.value.length, 1);
  assert.equal(result.value[0].titleStatus, "unverified");
});

test("rejects accessor-backed source metadata without invoking it", () => {
  let invoked = false;
  const source = { ...valid.sources[0] };
  Object.defineProperty(source, "title", { enumerable: true, get() { invoked = true; return "x"; } });
  assert.equal(validatePrivateSourceCatalog({ ...valid, sources: [source] }).code, "INVALID_SOURCE_ENTRY");
  assert.equal(invoked, false);
});
