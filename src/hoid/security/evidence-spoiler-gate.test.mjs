import test from "node:test";
import assert from "node:assert/strict";
import { authorizeEvidence } from "./evidence-spoiler-gate.mjs";

const evidence = { id: "ev-1", sourceUnits: [
  { workId: "mistborn-1", editionId: "ed-a", chapterOrdinal: 12 }
] };
const progress = { byWork: {
  "mistborn-1": { editionId: "ed-a", throughChapter: 12 }
} };

test("authorizes evidence at the exact read-through boundary", () => {
  assert.equal(authorizeEvidence({ evidence, progress }).allowed, true);
});
test("denies evidence beyond reader progress", () => {
  const result = authorizeEvidence({ evidence, progress: { byWork: {
    "mistborn-1": { editionId: "ed-a", throughChapter: 11 }
  }}});
  assert.deepEqual(result, { allowed: false, code: "BEYOND_READER_PROGRESS" });
});
test("denies missing progress instead of assuming permission", () => {
  assert.equal(authorizeEvidence({ evidence, progress: { byWork: {} } }).allowed, false);
});
test("denies an edition mismatch", () => {
  assert.equal(authorizeEvidence({ evidence, progress: { byWork: {
    "mistborn-1": { editionId: "ed-b", throughChapter: 99 }
  }} }).code, "PROGRESS_MISSING_OR_EDITION_MISMATCH");
});
test("checks every cross-work dependency, not just the primary book", () => {
  const crossWork = { id: "ev-2", sourceUnits: [
    ...evidence.sourceUnits,
    { workId: "stormlight-1", editionId: "ed-r", chapterOrdinal: 3 }
  ]};
  const result = authorizeEvidence({ evidence: crossWork, progress: { byWork: {
    "mistborn-1": { editionId: "ed-a", throughChapter: 12 },
    "stormlight-1": { editionId: "ed-r", throughChapter: 2 }
  }}});
  assert.equal(result.code, "BEYOND_READER_PROGRESS");
});
test("denies malformed chapter ordinals", () => {
  const malformed = { id: "ev-3", sourceUnits: [
    { workId: "mistborn-1", editionId: "ed-a", chapterOrdinal: 0 }
  ]};
  assert.equal(authorizeEvidence({ evidence: malformed, progress }).code, "INVALID_SOURCE_UNIT");
});
test("denies evidence with no source units", () => {
  assert.equal(authorizeEvidence({ evidence: { id: "empty", sourceUnits: [] }, progress }).code, "INVALID_EVIDENCE");
});
