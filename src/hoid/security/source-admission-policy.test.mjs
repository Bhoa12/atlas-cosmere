import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSourceAdmission } from "./source-admission-policy.mjs";

const digest = "a".repeat(64);

test("reader-owned private EPUB metadata requires verified structure and identity", () => {
  const result = evaluateSourceAdmission({
    sourceId: "private-work-1",
    origin: "reader_private_epub",
    lifecycle: "structurally_verified",
    readerOwned: true,
    metadataVerified: true,
    editionId: "edition-1",
    manifestId: "manifest-1",
    digest
  });
  assert.equal(result.allowed, true);
  assert.equal(result.narrativeEvidenceEnabled, false);
});

test("declared but uninspected private source is not admitted", () => {
  const result = evaluateSourceAdmission({
    sourceId: "cosmere-epub",
    origin: "reader_private_epub",
    lifecycle: "declared_not_ingested",
    readerOwned: true
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "PRIVATE_SOURCE_NOT_VERIFIED");
});

test("official author statements remain outside chapter evidence", () => {
  const result = evaluateSourceAdmission({
    sourceId: "author-qa-2026",
    origin: "external",
    sourceClass: "official_author_statement"
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "EXTERNAL_SOURCE_QUARANTINED");
});

test("community references remain quarantined", () => {
  const result = evaluateSourceAdmission({
    sourceId: "community-wiki",
    origin: "external",
    sourceClass: "community_reference"
  });
  assert.equal(result.allowed, false);
});

test("promotional non-canonical material is explicitly rejected", () => {
  const result = evaluateSourceAdmission({
    sourceId: "animated-short",
    origin: "external",
    sourceClass: "promotional_noncanonical"
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "NONCANONICAL_PROMOTIONAL_SOURCE");
});

test("invalid or unknown records fail closed", () => {
  assert.equal(evaluateSourceAdmission(null).allowed, false);
  assert.equal(evaluateSourceAdmission({ sourceId: "x", origin: "mystery" }).allowed, false);
});

test("private source cannot be admitted without a valid digest", () => {
  const result = evaluateSourceAdmission({
    sourceId: "private-work-1",
    origin: "reader_private_epub",
    lifecycle: "structurally_verified",
    readerOwned: true,
    metadataVerified: true,
    editionId: "edition-1",
    manifestId: "manifest-1",
    digest: "not-a-digest"
  });
  assert.equal(result.allowed, false);
});
