import test from "node:test";
import assert from "node:assert/strict";
import { validateBibliographyCatalog } from "./bibliography-catalog.mjs";

const valid = [
  { id: "the-final-empire", title: "El Imperio Final", collection: "cosmere", kind: "novel", sourceStatus: "declared_not_imported" },
  { id: "the-way-of-kings", title: "El camino de los reyes", collection: "roshar", kind: "novel", sourceStatus: "declared_not_imported" }
];

test("accepts metadata-only declared catalog entries", () => {
  const result = validateBibliographyCatalog(valid);
  assert.equal(result.ok, true);
  assert.equal(result.works.length, 2);
  assert.equal(Object.isFrozen(result.works), true);
  assert.equal(result.works[0].sourceStatus, "declared_not_imported");
});

test("rejects empty and oversized catalogs", () => {
  assert.equal(validateBibliographyCatalog([]).code, "invalid_catalog_size");
  assert.equal(validateBibliographyCatalog(Array(101).fill(valid[0])).code, "invalid_catalog_size");
});

test("rejects duplicate or malformed identifiers", () => {
  assert.equal(validateBibliographyCatalog([valid[0], valid[0]]).code, "invalid_or_duplicate_work_id");
  assert.equal(validateBibliographyCatalog([{ ...valid[0], id: "Bad ID" }]).code, "invalid_or_duplicate_work_id");
});

test("rejects missing required metadata", () => {
  const { title, ...missing } = valid[0];
  assert.equal(validateBibliographyCatalog([missing]).code, "invalid_catalog_fields");
});

test("rejects unsupported kinds and verification states", () => {
  assert.equal(validateBibliographyCatalog([{ ...valid[0], kind: "graphic-novel" }]).code, "unsupported_catalog_value");
  assert.equal(validateBibliographyCatalog([{ ...valid[0], sourceStatus: "verified" }]).code, "unsupported_catalog_value");
});

test("does not execute accessor-backed fields", () => {
  let invoked = false;
  const hostile = { ...valid[0] };
  Object.defineProperty(hostile, "title", { enumerable: true, get() { invoked = true; return "spoofed"; } });
  assert.equal(validateBibliographyCatalog([hostile]).code, "invalid_catalog_fields");
  assert.equal(invoked, false);
});

test("rejects sparse arrays and accessor-backed entries", () => {
  const sparse = [];
  sparse.length = 1;
  assert.equal(validateBibliographyCatalog(sparse).code, "invalid_catalog_entry");
  const accessorArray = [];
  Object.defineProperty(accessorArray, "0", { enumerable: true, get() { throw new Error("must not execute"); } });
  accessorArray.length = 1;
  assert.equal(validateBibliographyCatalog(accessorArray).code, "invalid_catalog_entry");
});

test("rejects non-plain records", () => {
  assert.equal(validateBibliographyCatalog([new Date()]).code, "invalid_catalog_entry");
});

test("does not infer chapters or reading order", () => {
  const result = validateBibliographyCatalog(valid);
  assert.equal("chapterCount" in result.works[0], false);
  assert.equal("readingOrder" in result.works[0], false);
});

test("returns immutable projections", () => {
  const result = validateBibliographyCatalog(valid);
  assert.throws(() => { result.works[0].title = "changed"; }, TypeError);
});
