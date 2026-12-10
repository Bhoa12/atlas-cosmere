const test = require("node:test");
const assert = require("node:assert/strict");

test("Hoid CI runtime exposes the required Node capabilities", () => {
  assert.equal(typeof process.version, "string");
  assert.equal(typeof structuredClone, "function");
  assert.equal(typeof Object.freeze, "function");
});
