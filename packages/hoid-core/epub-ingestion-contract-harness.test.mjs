import test from "node:test";
import assert from "node:assert/strict";
import {
  EPUB_INGESTION_SNAPSHOT,
  inspectEpubIngestionContracts
} from "./epub-ingestion-contract-harness.mjs";

test("pins each unmerged EPUB proposal to the reviewed SHA and base", () => {
  assert.equal(EPUB_INGESTION_SNAPSHOT.archive.base, "main");
  assert.equal(EPUB_INGESTION_SNAPSHOT.xml.base, "main");
  assert.equal(EPUB_INGESTION_SNAPSHOT.manifest.base, "main");
  assert.equal(EPUB_INGESTION_SNAPSHOT.resolver.correctedBase,
    "feat/hoid-opf-reference-validation-run16");
  for (const part of ["archive", "xml", "manifest"]) {
    assert.match(EPUB_INGESTION_SNAPSHOT[part].sha, /^[a-f0-9]{40}$/);
  }
});

test("detects the ZIP bytes to XML string adapter gap", () => {
  assert.equal(EPUB_INGESTION_SNAPSHOT.archive.metadataReadResult, "Uint8Array");
  assert.equal(EPUB_INGESTION_SNAPSHOT.xml.containerInput, "string");
  assert.ok(inspectEpubIngestionContracts().gaps.includes(
    "ARCHIVE_BYTES_TO_XML_TEXT_ADAPTER_MISSING"));
});

test("detects OPF spine and navigation shape mismatches", () => {
  assert.equal(EPUB_INGESTION_SNAPSHOT.xml.spineItemShape, "object:idref");
  assert.equal(EPUB_INGESTION_SNAPSHOT.manifest.spineInput, "string-id-array");
  assert.equal(EPUB_INGESTION_SNAPSHOT.xml.navigationShape, "descriptor-or-null");
  assert.equal(EPUB_INGESTION_SNAPSHOT.manifest.navigationInput, "label-href-kind-array");
  const gaps = inspectEpubIngestionContracts().gaps;
  assert.ok(gaps.includes("OPF_SPINE_NORMALIZATION_MISSING"));
  assert.ok(gaps.includes("NAVIGATION_DOCUMENT_PARSER_AND_NORMALIZATION_MISSING"));
});

test("does not treat a stacked URI resolver fix as integrated on main", () => {
  const r = EPUB_INGESTION_SNAPSHOT.resolver;
  assert.notEqual(r.correctedBase, "main");
  assert.equal(r.requiresArchiveMembershipCheck, true);
  const gaps = inspectEpubIngestionContracts().gaps;
  assert.ok(gaps.includes("CORRECTED_URI_RESOLVER_IS_STACKED"));
  assert.ok(gaps.includes("RESOLVED_PATH_MUST_BE_CHECKED_AGAINST_ARCHIVE_INDEX"));
});

test("records failed or absent CI without promoting either dependency", () => {
  assert.equal(EPUB_INGESTION_SNAPSHOT.archive.ci, "failure");
  assert.equal(EPUB_INGESTION_SNAPSHOT.manifest.ci, "no-pull-request-run-observed");
  assert.equal(inspectEpubIngestionContracts().ready, false);
});

test("keeps all declared private sources out of narrative evidence", () => {
  assert.equal(EPUB_INGESTION_SNAPSHOT.catalogue.workCount, 24);
  assert.equal(EPUB_INGESTION_SNAPSHOT.catalogue.status, "declared_not_ingested");
  assert.equal(EPUB_INGESTION_SNAPSHOT.catalogue.narrativeEvidenceEnabled, false);
});
