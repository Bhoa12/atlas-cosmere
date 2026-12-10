import { readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const hoidRoot = join(root, "src", "hoid");

export async function discoverHoidTests(directory = hoidRoot) {
  const found = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const path = join(current, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && entry.name.endsWith(".test.cjs")) found.push(path);
    }
  }
  await walk(directory);
  return found.sort();
}

async function main() {
  const tests = await discoverHoidTests();
  if (tests.length === 0) {
    process.stderr.write("Hoid test runner: no *.test.cjs files found; refusing a false-green run.\n");
    process.exitCode = 2;
    return;
  }
  process.stdout.write(`Hoid test runner: executing ${tests.length} test files.\n`);
  const result = spawnSync(process.execPath, ["--test", ...tests], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CI: "1" },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write(`Hoid test runner failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
