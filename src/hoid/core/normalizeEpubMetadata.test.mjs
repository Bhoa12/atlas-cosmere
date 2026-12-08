import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEpubMetadata } from "./normalizeEpubMetadata.mjs";

const valid = () => ({
  format: "epub-metadata-v1",
  sourceId: "private-source-1",
  packageId: "package-1",
  title: "Example title",
  language: "es",
  identifiers: [{ scheme: "ISBN", value: "000" }],
  navigation: [{ id: "nav-1", label: "Chapter label", href: "nav.xhtml#c1", kind: "chapter" }]
});

test("returns metadata only and never authorizes evidence", () => {
  const result = normalizeEpubMetadata(valid());
  assert.equal(result.status, "metadata-only");
  assert.equal(result.contentIndexed, false);
  assert.equal(result.evidenceAuthorized, false);
  assert.equal("text" in result, false);
});

test("fails closed when required identity is missing", () => {
  const input = valid();
  delete input.packageId;
  assert.deepEqual(normalizeEpubMetadata(input), {
    status: "unverified", reason: "metadata-incomplete"
  });
});

test("rejects malformed navigation entries", () => {
  const input = valid();
  input.navigation.push({ id: "bad", label: "Missing href" });
  assert.deepEqual(normalizeEpubMetadata(input), {
    status: "unverified", reason: "metadata-entry-invalid"
  });
});

test("does not execute accessor properties", () => {
  const input = valid();
  let called = false;
  Object.defineProperty(input, "title", { get() { called = true; return "x"; } });
  assert.equal(normalizeEpubMetadata(input).status, "unverified");
  assert.equal(called, false);
});
