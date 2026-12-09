const test = require("node:test");
const assert = require("node:assert/strict");
const { listDeclaredSources, validateSourceCatalog } = require("./privateSources.cjs");

test("catalog contains the declared inventory without asserting access", () => {
  const entries = listDeclaredSources();
  assert.equal(entries.length, 24);
  assert.ok(entries.every(entry => entry.status === "declared"));
  assert.equal(entries.filter(entry => entry.container === "cosmere.epub").length, 17);
  assert.equal(entries.filter(entry => entry.title === null).length, 5);
  assert.equal(validateSourceCatalog(entries).valid, true);
});

test("returned catalog is a defensive copy and uses canonical IDs", () => {
  const entries = listDeclaredSources();
  entries[0].title = "changed";
  assert.notEqual(listDeclaredSources()[0].title, "changed");
  assert.ok(listDeclaredSources().every(entry => entry.id === entry.id.trim()));
  assert.ok(listDeclaredSources().some(entry => entry.id === "yumi"));
});

test("rejects duplicate IDs, malformed entries, and non-arrays", () => {
  const entry = { id: "x", title: "X", container: "local", status: "declared" };
  assert.deepEqual(validateSourceCatalog([entry, entry]), {
    valid: false, code: "duplicate_id"
  });
  assert.deepEqual(validateSourceCatalog([{}]), {
    valid: false, code: "invalid_entry"
  });
  assert.deepEqual(validateSourceCatalog({}), {
    valid: false, code: "not_plain_array"
  });
});

test("rejects accessors without invoking them", () => {
  let invoked = false;
  const entry = { id: "x", title: null, container: "local", status: "declared" };
  Object.defineProperty(entry, "title", { enumerable: true, get() { invoked = true; return null; } });
  assert.equal(validateSourceCatalog([entry]).valid, false);
  assert.equal(invoked, false);

  const array = [];
  Object.defineProperty(array, "0", { enumerable: true, get() { invoked = true; return entry; } });
  array.length = 1;
  assert.equal(validateSourceCatalog(array).valid, false);
  assert.equal(invoked, false);
});

test("rejects sparse arrays, custom prototypes, symbols, and extra keys", () => {
  const sparse = new Array(1);
  assert.deepEqual(validateSourceCatalog(sparse), {
    valid: false, code: "invalid_entry_descriptor"
  });
  const custom = Object.assign(Object.create({ trusted: true }), {
    id: "x", title: "X", container: "local", status: "declared"
  });
  assert.equal(validateSourceCatalog([custom]).valid, false);
  const extra = { id: "x", title: "X", container: "local", status: "declared", extra: true };
  assert.equal(validateSourceCatalog([extra]).valid, false);
  const symbolic = { id: "x", title: "X", container: "local", status: "declared" };
  symbolic[Symbol("hidden")] = true;
  assert.equal(validateSourceCatalog([symbolic]).valid, false);
});

test("contains malformed proxy failures at the validation boundary", () => {
  const hostile = new Proxy([], { getOwnPropertyDescriptor() { throw new Error("blocked"); } });
  assert.deepEqual(validateSourceCatalog(hostile), {
    valid: false, code: "uninspectable_input"
  });
});
