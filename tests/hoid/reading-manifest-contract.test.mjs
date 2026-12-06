import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const schema = JSON.parse(await readFile(
  new URL("../../src/hoid/catalog/reading-manifest.schema.json", import.meta.url),
  "utf8",
));

test("manifest binds progress to work, edition and immutable revision", () => {
  assert.deepEqual(schema.required, ["schemaVersion", "workId", "editionId", "revision", "units"]);
  assert.equal(schema.properties.schemaVersion.const, 1);
  for (const key of ["workId", "editionId", "revision"]) {
    assert.equal(schema.properties[key].type, "string");
    assert.equal(schema.properties[key].minLength, 1);
  }
});

test("units have stable IDs, positive one-based ordinals and structural kinds", () => {
  const unit = schema.properties.units.items;
  assert.deepEqual(unit.required, ["unitId", "ordinal", "kind"]);
  assert.equal(unit.properties.ordinal.minimum, 1);
  assert.equal(unit.properties.ordinal.type, "integer");
  assert.ok(unit.properties.kind.enum.includes("chapter"));
});

test("manifest is closed and does not define narrative payload fields", () => {
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.properties.units.items.additionalProperties, false);
  for (const forbidden of ["text", "excerpt", "summary", "content", "passage"]) {
    assert.equal(forbidden in schema.properties, false);
    assert.equal(forbidden in schema.properties.units.items.properties, false);
  }
});
