import test from "node:test";
import assert from "node:assert/strict";
import { validateExplanationEnvelope } from "./validate-explanation-envelope.mjs";

const authorized = () => ["receipt-1", "receipt-2"];
const valid = () => ({
  summary: "Resumen sintético.",
  summaryEvidenceIds: ["receipt-1"],
  claims: [
    { id: "c1", kind: "fact", text: "Afirmación respaldada.", evidenceIds: ["receipt-1"] },
    { id: "c2", kind: "inference", text: "Interpretación derivada.", evidenceIds: ["receipt-1", "receipt-2"] },
    { id: "c3", kind: "hypothesis", text: "Hipótesis explícita.", evidenceIds: ["receipt-2"] },
  ],
});

test("accepts evidence-linked facts, inferences, hypotheses and summary", () => {
  const result = validateExplanationEnvelope(valid(), authorized());
  assert.equal(result.valid, true);
  assert.deepEqual(result.value.claims.map((claim) => claim.kind), ["fact", "inference", "hypothesis"]);
  assert.deepEqual(result.value.summaryEvidenceIds, ["receipt-1"]);
  assert.equal(Object.isFrozen(result.value.claims), true);
  assert.equal(Object.isFrozen(result.value.summaryEvidenceIds), true);
});

test("rejects provider-supplied authorization instead of trusting it", () => {
  const input = { ...valid(), authorizedEvidenceIds: ["forged-receipt"] };
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
});

test("rejects a claim citing evidence outside the server-authorized set", () => {
  const input = valid();
  input.claims[0].evidenceIds = ["future-chapter"];
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "UNAUTHORIZED_CLAIM_EVIDENCE");
});

test("requires server-authorized evidence for the summary itself", () => {
  const input = valid();
  input.summaryEvidenceIds = ["future-chapter"];
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "UNAUTHORIZED_SUMMARY_EVIDENCE");
  input.summaryEvidenceIds = [];
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
});

test("rejects empty claims and empty server authorization sets", () => {
  const input = valid();
  input.claims = [];
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
  assert.equal(validateExplanationEnvelope(valid(), []).code, "INVALID_ENVELOPE");
});

test("rejects unknown epistemic labels and claims without evidence", () => {
  const input = valid();
  input.claims[0].kind = "canon";
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_CLAIM");
  const other = valid();
  other.claims[0].evidenceIds = [];
  assert.equal(validateExplanationEnvelope(other, authorized()).code, "INVALID_CLAIM");
});

test("rejects duplicate claim identifiers, evidence IDs and malformed IDs", () => {
  const input = valid();
  input.claims[1].id = "c1";
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_CLAIM");
  assert.equal(validateExplanationEnvelope(valid(), ["receipt-1", "receipt-1"]).code,
    "INVALID_AUTHORIZED_EVIDENCE_SET");
  const malformed = valid();
  malformed.claims[0].id = " c1";
  assert.equal(validateExplanationEnvelope(malformed, authorized()).code, "INVALID_CLAIM");
});

test("rejects sparse arrays rather than allowing skipped slots", () => {
  const input = valid();
  input.claims = new Array(1);
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
  const other = valid();
  other.claims[0].evidenceIds = new Array(1);
  assert.equal(validateExplanationEnvelope(other, authorized()).code, "INVALID_CLAIM");
  assert.equal(validateExplanationEnvelope(valid(), new Array(1)).code, "INVALID_ENVELOPE");
});

test("rejects accessor-backed envelopes without invoking getters", () => {
  let invoked = false;
  const input = valid();
  Object.defineProperty(input, "summary", { enumerable: true, get() { invoked = true; return "x"; } });
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
  assert.equal(invoked, false);
});

test("rejects accessor-backed array entries without invoking getters", () => {
  let invoked = false;
  const input = valid();
  Object.defineProperty(input.summaryEvidenceIds, "0", {
    enumerable: true, configurable: true, get() { invoked = true; return "receipt-1"; },
  });
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
  assert.equal(invoked, false);
});

test("rejects oversized collections and altered array prototypes", () => {
  const input = valid();
  input.claims = Array.from({ length: 101 }, (_, index) => ({
    id: String(index), kind: "fact", text: "x", evidenceIds: ["receipt-1"],
  }));
  assert.equal(validateExplanationEnvelope(input, authorized()).code, "INVALID_ENVELOPE");
  const other = valid();
  Object.setPrototypeOf(other.claims, null);
  assert.equal(validateExplanationEnvelope(other, authorized()).code, "INVALID_ENVELOPE");
});
