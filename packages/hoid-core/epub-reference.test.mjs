import test from "node:test";
import assert from "node:assert/strict";
import { resolveEpubReference } from "./epub-reference.mjs";

test("resolves relative hrefs against the OPF directory", () => {
  assert.deepEqual(resolveEpubReference("OPS/package.opf", "Text/chapter%201.xhtml#part-2"),
    { ok: true, path: "OPS/Text/chapter 1.xhtml", fragment: "part-2" });
});
test("resolves fragment-only references to the OPF document", () => {
  assert.deepEqual(resolveEpubReference("OPS/package.opf", "#nav"),
    { ok: true, path: "OPS/package.opf", fragment: "nav" });
});
test("rejects literal and encoded traversal", () => {
  assert.equal(resolveEpubReference("OPS/package.opf", "../secret").code, "REFERENCE_PATH_UNSAFE");
  assert.equal(resolveEpubReference("OPS/package.opf", "%2e%2e/secret").code, "REFERENCE_PATH_UNSAFE");
  assert.equal(resolveEpubReference("OPS/package.opf", "%2E%2E%2fsecret").code, "REFERENCE_PATH_UNSAFE");
});
test("rejects absolute paths, schemes, query strings and backslashes", () => {
  for (const href of ["/root", "//host/file", "https://host/file", "a?b", "a\\b"])
    assert.equal(resolveEpubReference("OPS/package.opf", href).ok, false, href);
});
test("rejects malformed percent escapes and encoded separators", () => {
  assert.equal(resolveEpubReference("OPS/package.opf", "%ZZ").code, "REFERENCE_PATH_UNSAFE");
  assert.equal(resolveEpubReference("OPS/package.opf", "a%2fb").code, "REFERENCE_PATH_UNSAFE");
  assert.equal(resolveEpubReference("OPS/package.opf", "a%5Cb").code, "REFERENCE_PATH_UNSAFE");
});
test("rejects unsafe OPF paths", () => {
  assert.equal(resolveEpubReference("../package.opf", "nav.xhtml").code, "OPF_PATH_INVALID");
  assert.equal(resolveEpubReference("OPS\\package.opf", "nav.xhtml").code, "OPF_PATH_INVALID");
});
test("rejects malformed fragments", () => {
  assert.equal(resolveEpubReference("OPS/package.opf", "nav.xhtml#%ZZ").code, "FRAGMENT_INVALID");
  assert.equal(resolveEpubReference("OPS/package.opf", "nav.xhtml#").code, "FRAGMENT_INVALID");
  assert.equal(resolveEpubReference("OPS/package.opf", "nav.xhtml#bad%00id").code, "FRAGMENT_INVALID");
});
