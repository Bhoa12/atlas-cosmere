import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidenceBundle } from "./authorize-evidence-bundle.mjs";

const fixture = () => ({
  reader: { readerId: "reader-1" },
  progress: {
    readerId: "reader-1",
    byWork: {
      "mistborn-era1": { editionId: "es-mistborn", throughChapter: 12 },
      "stormlight-1": { editionId: "es-stormlight", throughChapter: 8 }
    }
  },
  sources: [
    { sourceId: "src-mistborn", workId: "mistborn-era1", editionId: "es-mistborn",
      manifestRevision: "m-1", digest: "sha256:mist", status: "verified", spoilerRisk: "low" },
    { sourceId: "src-stormlight", workId: "stormlight-1", editionId: "es-stormlight",
      manifestRevision: "s-1", digest: "sha256:storm", status: "verified", spoilerRisk: "low" }
  ],
  evidence: [
    { sourceId: "src-mistborn", editionId: "es-mistborn", manifestRevision: "m-1",
      digest: "sha256:mist", unitId: "mist-10", unitOrdinal: 10, requiredUnitOrdinals: [2, 5] },
    { sourceId: "src-stormlight", editionId: "es-stormlight", manifestRevision: "s-1",
      digest: "sha256:storm", unitId: "storm-7", unitOrdinal: 7, requiredUnitOrdinals: [3] }
  ],
  consents: []
});

test("authorizes a complete bundle spanning two works with independent frontiers", () => {
  const result = authorizeEvidenceBundle(fixture());
  assert.equal(result.allowed, true);
  assert.equal(result.receipts.length, 2);
  assert.equal(result.code, "COMPLETE_EVIDENCE_BUNDLE_AUTHORIZED");
});

test("denies the entire bundle when one work is beyond its reader frontier", () => {
  const input = fixture();
  input.evidence[1].unitOrdinal = 9;
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "BEYOND_READER_PROGRESS" });
});

test("denies the entire bundle when a cross-work prerequisite is unread", () => {
  const input = fixture();
  input.evidence[0].requiredUnitOrdinals = [2, 13];
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "BEYOND_READER_PROGRESS" });
});

test("denies mismatched edition in only one work", () => {
  const input = fixture();
  input.evidence[1].editionId = "wrong-edition";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "EDITION_MISMATCH" });
});

test("denies unverified sources", () => {
  const input = fixture();
  input.sources[1].status = "declared";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "SOURCE_NOT_VERIFIED" });
});

test("denies critical source without request-scoped consent", () => {
  const input = fixture();
  input.sources[1].spoilerRisk = "critical";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "EXPLICIT_SPOILER_CONSENT_REQUIRED" });
});

test("accepts consent only for the matching reader, work and source digest", () => {
  const input = fixture();
  input.sources[1].spoilerRisk = "high";
  input.consents = [{ readerId: "reader-1", workId: "stormlight-1",
    sourceDigest: "sha256:storm", scope: "single-source-request", explicit: true }];
  assert.equal(authorizeEvidenceBundle(input).allowed, true);
});

test("denies duplicate evidence identifiers", () => {
  const input = fixture();
  input.evidence[1].unitId = "mist-10";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "INVALID_OR_DUPLICATE_EVIDENCE" });
});

test("denies evidence whose source is absent", () => {
  const input = fixture();
  input.evidence[1].sourceId = "missing";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "EVIDENCE_SOURCE_MISSING" });
});

test("rejects accessor-backed source metadata without invoking it", () => {
  const input = fixture();
  let called = false;
  Object.defineProperty(input.sources[0], "digest", { enumerable: true, get() { called = true; return "sha256:mist"; } });
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "INVALID_OR_DUPLICATE_SOURCE" });
  assert.equal(called, false);
});

test("returns no partial receipts when a later item fails", () => {
  const input = fixture();
  input.evidence[1].unitOrdinal = 20;
  const result = authorizeEvidenceBundle(input);
  assert.deepEqual(result, { allowed: false, code: "BEYOND_READER_PROGRESS" });
  assert.equal(Object.hasOwn(result, "receipts"), false);
});

test("denies unknown source risk", () => {
  const input = fixture();
  input.sources[0].spoilerRisk = "unknown";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "UNKNOWN_SPOILER_RISK" });
});

test("denies reader identity mismatch", () => {
  const input = fixture();
  input.progress.readerId = "reader-2";
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "INVALID_BUNDLE_CONTEXT" });
});

test("rejects accessor-backed progress state without invoking it", () => {
  const input = fixture();
  let called = false;
  Object.defineProperty(input.progress.byWork["stormlight-1"], "throughChapter", {
    enumerable: true, get() { called = true; return 8; }
  });
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "INVALID_BUNDLE_CONTEXT" });
  assert.equal(called, false);
});

test("rejects sparse prerequisite arrays", () => {
  const input = fixture();
  input.evidence[0].requiredUnitOrdinals = new Array(2);
  assert.deepEqual(authorizeEvidenceBundle(input), { allowed: false, code: "INVALID_OR_DUPLICATE_EVIDENCE" });
});

test("allows a valid evidence unit with no prerequisite units", () => {
  const input = fixture();
  input.evidence[0].requiredUnitOrdinals = [];
  assert.equal(authorizeEvidenceBundle(input).allowed, true);
});
