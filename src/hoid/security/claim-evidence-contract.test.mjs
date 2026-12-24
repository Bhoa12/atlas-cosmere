import test from "node:test";
import assert from "node:assert/strict";
import { verifyClaimEvidence } from "./claim-evidence-contract.mjs";
const context = { bookId: "book-a", editionId: "edition-1", manifestId: "manifest-1", frontierOrdinal: 12, progressVerified: true };
const evidence = (overrides = {}) => ({
  id: "ev-1", bookId: "book-a", editionId: "edition-1", manifestId: "manifest-1",
  unitOrdinal: 8, provenanceVerified: true, authorized: true, scope: "book-local", ...overrides,
});
const claim = (overrides = {}) => ({
  id: "claim-1", type: "fact", text: "Synthetic supported statement.", evidenceIds: ["ev-1"], ...overrides,
});
test("accepts authorized evidence inside the reading frontier", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim()], evidence: [evidence()] });
  assert.equal(r.ok, true); assert.equal(r.accepted.length, 1);
});
test("rejects evidence beyond confirmed progress", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim()], evidence: [evidence({ unitOrdinal: 13 })] });
  assert.deepEqual(r.rejected[0].reasons, ["EVIDENCE_BEYOND_READING_FRONTIER"]);
});
test("rejects cross-book, edition and manifest evidence", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim()], evidence: [evidence({ bookId: "b", editionId: "e", manifestId: "m" })] });
  assert.deepEqual(r.rejected[0].reasons, ["BOOK_MISMATCH", "EDITION_MISMATCH", "MANIFEST_MISMATCH"]);
});
test("rejects unverified progress and provenance", () => {
  const a = verifyClaimEvidence({ readingContext: { ...context, progressVerified: false }, claims: [claim()], evidence: [evidence()] });
  assert.equal(a.rejected[0].reasons[0], "READING_CONTEXT_NOT_VERIFIED");
  const b = verifyClaimEvidence({ readingContext: context, claims: [claim()], evidence: [evidence({ provenanceVerified: false })] });
  assert.ok(b.rejected[0].reasons.includes("EVIDENCE_NOT_AUTHORIZED"));
});
test("requires at least one evidence reference", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim({ evidenceIds: [] })], evidence: [evidence()] });
  assert.ok(r.rejected[0].reasons.includes("EVIDENCE_REFERENCES_REQUIRED"));
});
test("rejects cross-work evidence scope", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim()], evidence: [evidence({ scope: "cosmere-global" })] });
  assert.ok(r.rejected[0].reasons.includes("EVIDENCE_SCOPE_NOT_BOOK_LOCAL"));
});
test("rejected output omits claim text and evidence payload", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim({ text: "PRIVATE CLAIM TEXT" })], evidence: [evidence({ authorized: false, text: "PRIVATE SOURCE TEXT" })] });
  const s = JSON.stringify(r.rejected);
  assert.equal(s.includes("PRIVATE CLAIM TEXT"), false); assert.equal(s.includes("PRIVATE SOURCE TEXT"), false);
});
test("rejects sparse arrays and accessor-backed envelopes without invoking getters", () => {
  const sparse = []; sparse.length = 1;
  assert.equal(verifyClaimEvidence({ readingContext: context, claims: sparse, evidence: [] }).rejected[0].reasons[0], "INVALID_ENVELOPE");
  let invoked = false; const hostile = {};
  Object.defineProperty(hostile, "readingContext", { get() { invoked = true; return context; } });
  assert.equal(verifyClaimEvidence(hostile).rejected[0].reasons[0], "INVALID_ENVELOPE");
  assert.equal(invoked, false);
});
test("keeps interpretation and theory distinct from fact", () => {
  const r = verifyClaimEvidence({ readingContext: context, claims: [claim({ type: "interpretation" }), claim({ id: "claim-2", type: "theory" })], evidence: [evidence()] });
  assert.deepEqual(r.accepted.map((x) => x.type), ["interpretation", "theory"]);
});
