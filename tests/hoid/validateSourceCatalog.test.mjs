import test from "node:test";
import assert from "node:assert/strict";
import { validateSourceCatalog } from "../../src/hoid/catalog/validateSourceCatalog.mjs";

const valid = {
  sourceId: "src-001", containerId: "private-handle-001", workId: "work-001",
  title: "Synthetic work", format: "epub", indexStatus: "verified",
  unitMapStatus: "unverified", contentAccessStatus: "not_checked",
  rightsPolicy: "metadata-and-original-summary-only"
};

test("accepts metadata-only catalog entries", () => {
  assert.deepEqual(validateSourceCatalog([valid]), { valid: true, errors: [] });
});
test("rejects path-like and URL container handles", () => {
  for (const containerId of ["/private/book.epub", "../book.epub", "https://example.test/book"]) {
    assert.equal(validateSourceCatalog([{...valid, containerId}]).valid, false);
  }
});
test("rejects unknown fields and incorrect rights policy", () => {
  const result = validateSourceCatalog([{...valid, passageText:"protected text", rightsPolicy:"full-text"}]);
  assert.ok(result.errors.some(x => x.includes("unknown_field:passageText")));
  assert.ok(result.errors.includes("entries[0]:invalid_rightsPolicy"));
});
test("rejects duplicate source and container identifiers", () => {
  const result = validateSourceCatalog([valid, {...valid, workId:"work-002"}]);
  assert.ok(result.errors.includes("entries[1]:duplicate_sourceId"));
  assert.ok(result.errors.includes("entries[1]:duplicate_containerId"));
});
test("fails closed for malformed records and unsupported states", () => {
  const result = validateSourceCatalog([null, {...valid, indexStatus:"trusted", format:"pdf"}]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("entries[1]:invalid_indexStatus"));
  assert.ok(result.errors.includes("entries[1]:invalid_format"));
});
test("rejects sparse catalog arrays instead of silently skipping missing entries", () => {
  const sparse = [];
  sparse.length = 1;
  const result = validateSourceCatalog(sparse);
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ["entries[0]:sparse_entry"]);
});
