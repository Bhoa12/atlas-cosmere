#!/usr/bin/env node
import { readdir } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const testRoot = resolve(root, "src/hoid");

export async function discoverTests(directory = testRoot) {
  const found = [];
  async function visit(current) {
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
      const path = resolve(current, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile() && entry.name.endsWith(".test.cjs")) found.push(path);
    }
  }
  await visit(directory);
  return found.sort();
}

export async function run() {
  const files = await discoverTests();
  if (files.length === 0) {
    process.stderr.write("Hoid test runner: no *.test.cjs files found; refusing a false-green run.\n");
    return 2;
  }
  process.stdout.write(`Hoid test runner: ${files.length} test file(s).\n`);
  for (const file of files) {
    process.stdout.write(`\n→ ${relative(root, file).split(sep).join("/")}\n`);
    const result = spawnSync(process.execPath, ["--test", file], {
      cwd: root, stdio: "inherit", env: process.env
    });
    if (result.error) {
      process.stderr.write(`${result.error.message}\n`);
      return 1;
    }
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().then(code => { process.exitCode = code; }).catch(error => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
  });
}
