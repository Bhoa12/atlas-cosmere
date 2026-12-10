const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

test("discoverTests sorts nested test files and ignores symlinks", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "hoid-runner-"));
  try {
    await fs.mkdir(path.join(dir, "z"));
    await fs.mkdir(path.join(dir, "a"));
    await fs.writeFile(path.join(dir, "z", "b.test.cjs"), "");
    await fs.writeFile(path.join(dir, "a", "a.test.cjs"), "");
    await fs.writeFile(path.join(dir, "a", "ignored.spec.cjs"), "");
    await fs.symlink(path.join(dir, "z"), path.join(dir, "linked"));
    const { discoverTests } = await import(pathToFileURL(path.resolve("scripts/hoid-test-runner.mjs")));
    const files = await discoverTests(dir);
    assert.deepEqual(files.map(file => path.relative(dir, file).split(path.sep).join("/")), [
      "a/a.test.cjs", "z/b.test.cjs"
    ]);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("discoverTests returns empty for a missing directory", async () => {
  const { discoverTests } = await import(pathToFileURL(path.resolve("scripts/hoid-test-runner.mjs")));
  assert.deepEqual(await discoverTests(path.join(os.tmpdir(), "hoid-does-not-exist-" + process.pid)), []);
});
