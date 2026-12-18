import test from "node:test";
import assert from "node:assert/strict";
import { EXPECTED_PRIVATE_CATALOG, validateIngestionReport } from "./validate-ingestion-report.mjs";

function report() {
  return {
    reportVersion: 1,
    generatedAt: "2026-12-18T01:00:00.000Z",
    parser: { name: "synthetic-epub-parser", version: "0.1.0" },
    entries: EXPECTED_PRIVATE_CATALOG.map((source) => ({
      ...source,
      detectedTitle: null,
      editionId: null,
      contentDigest: null,
      manifestRevision: null,
      status: "unverified",
      warnings: [],
      units: []
    }))
  };
}

test("accepts the complete declared 24-source inventory without claiming ingestion", () => {
  const result = validateIngestionReport(report());
  assert.equal(result.valid, true);
  assert.equal(result.entryCount, 24);
  assert.equal(result.availableCount, 0);
});

test("rejects a missing, duplicated, or unknown source", () => {
  const missing = report();
  missing.entries.pop();
  assert.equal(validateIngestionReport(missing).code, "INVALID_REPORT_METADATA");

  const duplicate = report();
  duplicate.entries[23] = { ...duplicate.entries[22] };
  assert.equal(validateIngestionReport(duplicate).code, "UNKNOWN_OR_DUPLICATE_SOURCE");

  const unknown = report();
  unknown.entries[0].sourceId = "external-book";
  assert.equal(validateIngestionReport(unknown).code, "UNKNOWN_OR_DUPLICATE_SOURCE");
});

test("rejects collection or declared-title drift", () => {
  const value = report();
  value.entries[0].declaredTitle = "Different title";
  assert.equal(validateIngestionReport(value).code, "SOURCE_CATALOG_MISMATCH");
});

test("available entries require digest, edition, manifest and structural units", () => {
  const value = report();
  value.entries[0].status = "available";
  value.entries[0].detectedTitle = "El Imperio Final";
  value.entries[0].editionId = "edition-1";
  value.entries[0].contentDigest = `sha256:${"a".repeat(64)}`;
  value.entries[0].manifestRevision = "manifest-1";
  assert.equal(validateIngestionReport(value).code, "AVAILABLE_SOURCE_INCOMPLETE");

  value.entries[0].units = [{ unitId: "u1", kind: "chapter", spinePosition: 0, chapterOrdinal: 1 }];
  assert.equal(validateIngestionReport(value).valid, true);
});

test("rejects duplicate or non-monotonic structural positions", () => {
  const value = report();
  value.entries[0].units = [
    { unitId: "u1", kind: "front-matter", spinePosition: 0 },
    { unitId: "u2", kind: "chapter", spinePosition: 0, chapterOrdinal: 1 }
  ];
  assert.equal(validateIngestionReport(value).code, "INVALID_READING_UNIT");
});

test("rejects narrative payload fields and accessor properties without executing them", () => {
  const extra = report();
  extra.entries[0].passage = "protected text";
  assert.equal(validateIngestionReport(extra).code, "INVALID_SOURCE_ENTRY");

  let called = false;
  const hostile = report();
  Object.defineProperty(hostile.entries[0], "detectedTitle", {
    enumerable: true,
    get() { called = true; return "El Imperio Final"; }
  });
  assert.equal(validateIngestionReport(hostile).code, "INVALID_SOURCE_ENTRY");
  assert.equal(called, false);
});
