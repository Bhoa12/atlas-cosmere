import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidence } from "./authorize-evidence.mjs";

const base = () => ({
  reader: { readerId: "reader-1" },
  progress: {
    readerId: "reader-1",
    byWork: { "mistborn-era1": { editionId: "edition-es-1", throughChapter: 12 } }
  },
  source: {
    sourceId: "source-1", workId: "mistborn-era1",
    editionId: "edition-es-1", manifestRevision: "manifest-7",
    digest: "sha256:abc", status: "verified", spoilerRisk: "low"
  },
  evidence: {
    sourceId: "source-1", editionId: "edition-es-1",
    manifestRevision: "manifest-7", digest: "sha256:abc",
    unitId: "chapter-10", unitOrdinal: 10, requiredUnitOrdinals: [2, 5]
  }
});

test("authorizes verified evidence through the canonical chapter frontier gate", () => {
  const result = authorizeEvidence(base());
  assert.equal(result.allowed, true);
  assert.equal(result.code, "AUTHORIZED_WITH_VERIFIED_SOURCE");
});

for (const [name, mutate, code] of [
  ["reader mismatch", x => { x.progress.readerId = "other"; }, "READER_MISMATCH"],
  ["edition mismatch", x => { x.evidence.editionId = "other"; }, "EDITION_MISMATCH"],
  ["manifest mismatch", x => { x.evidence.manifestRevision = "old"; }, "MANIFEST_MISMATCH"],
  ["digest mismatch", x => { x.evidence.digest = "sha256:forged"; }, "SOURCE_DIGEST_MISMATCH"],
  ["unverified source", x => { x.source.status = "declared"; }, "SOURCE_NOT_VERIFIED"],
  ["future unit", x => { x.evidence.unitOrdinal = 13; }, "BEYOND_READER_PROGRESS"],
  ["unread prerequisite", x => { x.evidence.requiredUnitOrdinals = [2, 13]; }, "BEYOND_READER_PROGRESS"],
  ["unknown risk", x => { x.source.spoilerRisk = "unknown"; }, "UNKNOWN_SPOILER_RISK"],
  ["unknown dependency closure", x => { x.evidence.requiredUnitOrdinals = null; }, "UNKNOWN_UNIT_OR_DEPENDENCY_CLOSURE"]
]) {
  test(`denies ${name}`, () => {
    const input = base();
    mutate(input);
    assert.deepEqual(authorizeEvidence(input), { allowed: false, code });
  });
}

test("high-risk evidence requires explicit request-scoped consent", () => {
  const input = base();
  input.source.spoilerRisk = "critical";
  assert.equal(authorizeEvidence(input).code, "EXPLICIT_SPOILER_CONSENT_REQUIRED");
  input.consent = {
    readerId: "reader-1", workId: "mistborn-era1",
    sourceDigest: "sha256:abc", scope: "single-source-request", explicit: true
  };
  assert.equal(authorizeEvidence(input).allowed, true);
});

test("consent for another source does not authorize this evidence", () => {
  const input = base();
  input.source.spoilerRisk = "high";
  input.consent = {
    readerId: "reader-1", workId: "mistborn-era1",
    sourceDigest: "sha256:other", scope: "single-source-request", explicit: true
  };
  assert.equal(authorizeEvidence(input).code, "EXPLICIT_SPOILER_CONSENT_REQUIRED");
});

test("missing context fails closed", () => {
  assert.deepEqual(authorizeEvidence({}), { allowed: false, code: "MISSING_CONTEXT" });
});
