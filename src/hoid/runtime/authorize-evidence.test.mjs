import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidence } from "./authorize-evidence.mjs";

const base = () => ({
  reader: { readerId: "reader-1" },
  progress: {
    readerId: "reader-1", workId: "mistborn-era1",
    editionId: "edition-es-1", manifestRevision: "manifest-7",
    completedThroughOrdinal: 12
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

test("authorizes evidence within the exact verified edition and frontier", () => {
  const result = authorizeEvidence(base());
  assert.equal(result.allowed, true);
  assert.equal(result.authorization.unitId, "chapter-10");
});

for (const [name, mutate, code] of [
  ["reader mismatch", x => { x.progress.readerId = "other"; }, "reader_mismatch"],
  ["edition mismatch", x => { x.evidence.editionId = "other"; }, "edition_mismatch"],
  ["manifest mismatch", x => { x.evidence.manifestRevision = "old"; }, "manifest_mismatch"],
  ["digest mismatch", x => { x.evidence.digest = "sha256:forged"; }, "digest_mismatch"],
  ["unverified source", x => { x.source.status = "declared"; }, "source_not_verified"],
  ["future unit", x => { x.evidence.unitOrdinal = 13; }, "beyond_reading_frontier"],
  ["unread prerequisite", x => { x.evidence.requiredUnitOrdinals = [2, 13]; }, "dependency_not_read"],
  ["unknown risk", x => { x.source.spoilerRisk = "unknown"; }, "unknown_spoiler_risk"],
  ["unknown dependency closure", x => { x.evidence.requiredUnitOrdinals = null; }, "unknown_dependency_closure"]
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
  assert.equal(authorizeEvidence(input).code, "explicit_spoiler_consent_required");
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
  assert.equal(authorizeEvidence(input).code, "explicit_spoiler_consent_required");
});

test("missing context fails closed", () => {
  assert.deepEqual(authorizeEvidence({}), { allowed: false, code: "missing_context" });
});
