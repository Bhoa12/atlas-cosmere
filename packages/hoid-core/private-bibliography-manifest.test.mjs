import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateBibliographyCatalog } from "./bibliography-catalog.mjs";

test("declared private bibliography manifest is valid metadata only", async () => {
  const raw = await readFile(new URL("../../data/hoid/catalog/private-bibliography.json", import.meta.url), "utf8");
  const manifest = JSON.parse(raw);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.status, "metadata_only_not_imported");
  assert.equal(manifest.works.length, 24);
  assert.equal(validateBibliographyCatalog(manifest.works).ok, true);
  assert.ok(manifest.works.every(work => work.sourceStatus === "declared_not_imported"));
  assert.ok(manifest.works.every(work => !("chapterCount" in work) && !("summary" in work)));
});
