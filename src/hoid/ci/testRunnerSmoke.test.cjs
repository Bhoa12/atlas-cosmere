const test = require("node:test");
const assert = require("node:assert/strict");

test("Hoid CI smoke test runs on the built-in Node test runner", () => {
  assert.equal(process.env.CI, "1");
});
