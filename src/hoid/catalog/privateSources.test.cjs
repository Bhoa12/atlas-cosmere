const test = require("node:test");
const assert = require("node:assert/strict");
const { listDeclaredSources, validateSourceCatalog } = require("./privateSources.cjs");

test("catalog contains the user-declared inventory without asserting access", () => {
  const entries = listDeclaredSources();
  assert.equal(entries.length, 24);
  assert.ok(entries.every(entry => entry.status === "declared"));
  assert.equal(entries.filter(entry => entry.container === "cosmere.epub").length, 17);
  assert.equal(entries.filter(entry => entry.title === null).length, 5);
  assert.equal(validateSourceCatalog(entries).valid, true);
});

test("returned catalog is a defensive copy", () => {
  const entries = listDeclaredSources();
  entries[0].title = "changed";
  assert.notEqual(listDeclaredSources()[0].title, "changed");
});

test("rejects duplicate IDs and malformed entries", () => {
  const entry = { id: "x", title: "X", container: "local", status: "declared" };
  assert.deepEqual(validateSourceCatalog([entry, entry]), {
    valid: false, code: "duplicate_id"
  });
  assert.deepEqual(validateSourceCatalog([{}]), {
    valid: false, code: "invalid_entry"
  });
  assert.deepEqual(validateSourceCatalog({}), {
    valid: false, code: "not_array"
  });
});
