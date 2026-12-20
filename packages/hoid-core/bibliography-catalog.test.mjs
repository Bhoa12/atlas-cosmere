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

test("validator rejects accessor-backed work fields without evaluating getters", () => {
  let getterCalls = 0;
  const hostileWork = Object.create(Object.getPrototypeOf(BIBLIOGRAPHY_CATALOG[0]));
  for (const [key, value] of Object.entries(BIBLIOGRAPHY_CATALOG[0])) {
    Object.defineProperty(hostileWork, key, {
      enumerable: true,
      configurable: true,
      ...(key === "title"
        ? { get() { getterCalls += 1; return value; } }
        : { value, writable: false }),
    });
  }
  assert.throws(() => validateBibliographyCatalog([hostileWork]), /own data property/);
  assert.equal(getterCalls, 0);
});

test("validator rejects sparse arrays and arrays with extra properties", () => {
  const sparse = new Array(1);
  assert.throws(() => validateBibliographyCatalog(sparse), /dense/);
  const extended = [BIBLIOGRAPHY_CATALOG[0]];
  extended.untrusted = true;
  assert.throws(() => validateBibliographyCatalog(extended), /dense/);
});

test("lookup and listing validate custom catalogues before reading them", () => {
  const hostileWork = { ...BIBLIOGRAPHY_CATALOG[0] };
  Object.defineProperty(hostileWork, "id", {
    configurable: true,
    enumerable: true,
    get() { throw new Error("getter executed"); },
  });
  const hostile = [hostileWork];
  assert.throws(() => getBibliographyWork("elantris", hostile), /own data property/);
  assert.throws(() => listDeclaredWorks(undefined, hostile), /own data property/);
});


test("lookup and listing return immutable snapshots, not caller-owned records", () => {
  const mutableWork = { ...BIBLIOGRAPHY_CATALOG[0] };
  const customCatalog = [mutableWork];
  const found = getBibliographyWork(mutableWork.id, customCatalog);
  assert.notEqual(found, mutableWork);
  assert.equal(Object.isFrozen(found), true);
  assert.throws(() => { found.title = "tampered"; }, TypeError);
  assert.equal(mutableWork.title, "El Imperio Final");

  const listed = listDeclaredWorks(undefined, customCatalog);
  assert.equal(Object.isFrozen(listed), true);
  assert.notEqual(listed[0], mutableWork);
  assert.equal(Object.isFrozen(listed[0]), true);
  assert.throws(() => { listed[0].title = "tampered"; }, TypeError);
  assert.equal(mutableWork.title, "El Imperio Final");
});
