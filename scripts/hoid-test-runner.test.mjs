import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverHoidTests } from "./hoid-test-runner.mjs";

test("discovers nested Hoid test files deterministically and ignores other files", async () => {
  const root = await mkdtemp(join(tmpdir(), "hoid-tests-"));
  try {
    await mkdir(join(root, "z"), { recursive: true });
    await mkdir(join(root, "a"), { recursive: true });
    await writeFile(join(root, "z", "b.test.cjs"), "");
    await writeFile(join(root, "a", "a.test.cjs"), "");
    await writeFile(join(root, "a", "notes.md"), "");
    assert.deepEqual(
      (await discoverHoidTests(root)).map((path) => path.slice(root.length + 1)),
      ["a/a.test.cjs", "z/b.test.cjs"],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("returns an empty list for a missing Hoid test directory", async () => {
  const missing = join(tmpdir(), "hoid-directory-that-does-not-exist");
  assert.deepEqual(await discoverHoidTests(missing), []);
});
