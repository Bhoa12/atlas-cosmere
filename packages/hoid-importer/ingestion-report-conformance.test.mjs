import test from "node:test";
import assert from "node:assert/strict";
import { validateIngestionReportAgainstCatalog } from "./ingestion-report-conformance.mjs";

const catalog = [
  { id: "the-final-empire", title: "El Imperio Final" },
  { id: "elantris", title: "Elantris" },
  { id: "the-way-of-kings", title: "El camino de los reyes" }
];
const digest = "a".repeat(64);
const report = () => ({
  schemaVersion: 1,
  works: catalog.map((work, index) => ({
    workId: work.id, title: work.title, sourceId: `source-${index}`,
    status: index === 1 ? "unavailable" : "available",
    edition: { editionId: `edition-${index}`, sha256: digest, manifestRevision: "manifest-v1" },
    units: index === 1 ? [] : [{ unitId: `unit-${index}-1` }],
    warnings: []
  }))
});

test("accepts exact catalog coverage and returns only available work IDs", () => {
  const result = validateIngestionReportAgainstCatalog(catalog, report());
  assert.equal(result.ok, true);
  assert.deepEqual(result.readyWorkIds, ["the-final-empire", "the-way-of-kings"]);
  assert.equal(result.unavailableCount, 1);
});
test("rejects missing or extra catalog entries", () => {
  const value = report(); value.works.pop();
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "inventory_count_mismatch");
});
test("rejects unknown work IDs and title mismatches", () => {
  const value = report(); value.works[0].title = "Wrong title";
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "catalog_identity_mismatch");
});
test("rejects duplicate work IDs", () => {
  const value = report(); value.works[1].workId = value.works[0].workId;
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "catalog_identity_mismatch");
});
test("rejects duplicate source IDs", () => {
  const value = report(); value.works[1].sourceId = value.works[0].sourceId;
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "duplicate_or_missing_source_id");
});
test("rejects duplicate unit IDs across works", () => {
  const value = report(); value.works[2].units[0].unitId = value.works[0].units[0].unitId;
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "duplicate_or_missing_unit_id");
});
test("rejects available sources without structural units", () => {
  const value = report(); value.works[0].units = [];
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "available_source_without_units");
});
test("rejects units attached to unavailable sources", () => {
  const value = report(); value.works[1].units = [{ unitId: "unexpected" }];
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "unavailable_source_has_units");
});
test("rejects invalid edition attestations", () => {
  const value = report(); value.works[0].edition.sha256 = "not-a-digest";
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "invalid_edition_attestation");
});
test("does not execute accessor properties", () => {
  const value = report(); let called = false;
  Object.defineProperty(value.works[0], "title", { get() { called = true; return "El Imperio Final"; } });
  assert.equal(validateIngestionReportAgainstCatalog(catalog, value).code, "catalog_identity_mismatch");
  assert.equal(called, false);
});
