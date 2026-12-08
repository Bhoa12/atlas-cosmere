import test from "node:test";
import assert from "node:assert/strict";
import { resolveEpubResourceHref } from "./resolveEpubResourceHref.mjs";

test("resolves a relative resource and fragment", () => {
  assert.deepEqual(resolveEpubResourceHref("OPS/nav.xhtml", "text/ch1.xhtml#start"), {
    status: "locator-only", path: "OPS/text/ch1.xhtml", fragment: "start",
    contentRead: false, evidenceAuthorized: false
  });
});

test("allows parent traversal only while remaining inside archive root", () => {
  assert.equal(resolveEpubResourceHref("OPS/nav.xhtml", "../Images/cover%20art.jpg").path, "Images/cover art.jpg");
  assert.equal(resolveEpubResourceHref("OPS/nav.xhtml", "../../../secret").status, "unverified");
});

test("rejects absolute, scheme, protocol-relative and backslash paths", () => {
  for (const href of ["/secret", "//host/file", "https://host/file", "javascript:alert(1)", "..\\secret"]) {
    assert.equal(resolveEpubResourceHref("OPS/nav.xhtml", href).status, "unverified");
  }
});

test("rejects encoded traversal, malformed escapes and encoded separators", () => {
  for (const href of ["%2e%2e/%2e%2e/secret", "bad%ZZ", "a%2fb"]) {
    assert.equal(resolveEpubResourceHref("OPS/nav.xhtml", href).status, "unverified");
  }
});

test("does not mistake query or fragment for archive path", () => {
  assert.deepEqual(resolveEpubResourceHref("OPS/nav.xhtml", "text/ch1.xhtml?mode=1#part%202"), {
    status: "locator-only", path: "OPS/text/ch1.xhtml", fragment: "part 2",
    contentRead: false, evidenceAuthorized: false
  });
});

test("rejects malformed base and control characters", () => {
  assert.equal(resolveEpubResourceHref("../nav.xhtml", "chapter.xhtml").status, "unverified");
  assert.equal(resolveEpubResourceHref("OPS/nav.xhtml", "chapter\n.xhtml").status, "unverified");
});
