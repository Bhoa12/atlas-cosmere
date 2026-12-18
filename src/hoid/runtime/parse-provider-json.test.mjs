import test from "node:test";
import assert from "node:assert/strict";
import { parseProviderJson } from "./parse-provider-json.mjs";

test("parses a bounded JSON object and freezes its nested values", () => {
  const result = parseProviderJson('{"summary":"safe","claims":[{"id":"c1"}]}');
  assert.equal(result.ok, true);
  assert.equal(Object.isFrozen(result.value), true);
  assert.equal(Object.isFrozen(result.value.claims), true);
  assert.equal(Object.isFrozen(result.value.claims[0]), true);
  assert.equal(result.value.summary, "safe");
});

test("rejects non-string input before touching provider objects", () => {
  let invoked = false;
  const hostile = new Proxy({}, { ownKeys() { invoked = true; throw new Error("trap"); } });
  assert.equal(parseProviderJson(hostile).code, "INVALID_INPUT");
  assert.equal(invoked, false);
});

test("rejects empty and oversized UTF-8 payloads", () => {
  assert.equal(parseProviderJson("").code, "EMPTY_INPUT");
  assert.equal(parseProviderJson('"ááá"', 5).code, "RESPONSE_TOO_LARGE");
});

test("enforces the configured byte-limit range", () => {
  assert.equal(parseProviderJson("{}", 0).code, "INVALID_INPUT");
  assert.equal(parseProviderJson("{}", 1024 * 1024 + 1).code, "INVALID_INPUT");
  assert.equal(parseProviderJson("{}", 2).ok, true);
});

test("rejects malformed JSON", () => {
  assert.equal(parseProviderJson('{"summary":').code, "INVALID_JSON");
});

test("rejects JSON roots that are not objects", () => {
  assert.equal(parseProviderJson("null").code, "INVALID_ROOT");
  assert.equal(parseProviderJson("[]").code, "INVALID_ROOT");
  assert.equal(parseProviderJson('"text"').code, "INVALID_ROOT");
  assert.equal(parseProviderJson("42").code, "INVALID_ROOT");
});

test("rejects deeply nested JSON without exhausting the call stack", () => {
  const nested = '{"x":'.repeat(65) + "0" + "}".repeat(65);
  assert.equal(parseProviderJson(nested).code, "JSON_TOO_DEEP");
});

test("preserves ordinary JSON fields without accepting live objects", () => {
  const result = parseProviderJson('{"__proto__":{"polluted":true},"kind":"fact"}');
  assert.equal(result.ok, true);
  assert.equal(Object.hasOwn(result.value, "__proto__"), true);
  assert.equal({}.polluted, undefined);
});
