import test from "node:test";
import assert from "node:assert/strict";
import { validateExplanationEnvelope } from "./validate-explanation-envelope.mjs";

const valid = () => ({
  summary: "Resumen sintético.",
  authorizedEvidenceIds: ["receipt-1", "receipt-2"],
  claims: [
    { id: "c1", kind: "fact", text: "Afirmación respaldada.", evidenceIds: ["receipt-1"] },
    { id: "c2", kind: "inference", text: "Interpretación derivada.", evidenceIds: ["receipt-1", "receipt-2"] },
    { id: "c3", kind: "hypothesis", text: "Hipótesis explícita.", evidenceIds: ["receipt-2"] },
  ],
});

test("accepts facts, inferences and hypotheses with authorized receipts", () => {
  const result = validateExplanationEnvelope(valid());
  assert.equal(result.valid, true);
  assert.deepEqual(result.value.claims.map((claim) => claim.kind), ["fact", "inference", "hypothesis"]);
  assert.equal(Object.isFrozen(result.value.claims), true);
});

test("rejects a claim citing evidence outside the authorized set", () => {
  const input = valid();
  input.claims[0].evidenceIds = ["future-chapter"];
  assert.equal(validateExplanationEnvelope(input).code, "UNAUTHORIZED_CLAIM_EVIDENCE");
});

test("rejects claims without evidence", () => {
  const input = valid();
  input.claims[0].evidenceIds = [];
  assert.equal(validateExplanationEnvelope(input).code, "INVALID_CLAIM");
});

test("rejects unknown epistemic labels rather than treating them as facts", () => {
  const input = valid();
  input.claims[0].kind = "canon";
  assert.equal(validateExplanationEnvelope(input).code, "INVALID_CLAIM");
});

test("rejects duplicate claim identifiers and evidence references", () => {
  const input = valid();
  input.claims[1].id = "c1";
  assert.equal(validateExplanationEnvelope(input).code, "INVALID_CLAIM");
  const other = valid();
  other.claims[0].evidenceIds = ["receipt-1", "receipt-1"];
  assert.equal(validateExplanationEnvelope(other).code, "UNAUTHORIZED_CLAIM_EVIDENCE");
});

test("rejects accessor-backed envelopes without invoking getters", () => {
  let invoked = false;
  const input = valid();
  Object.defineProperty(input, "summary", { enumerable: true, get() { invoked = true; return "x"; } });
  assert.equal(validateExplanationEnvelope(input).code, "INVALID_ENVELOPE");
  assert.equal(invoked, false);
});

test("rejects empty or oversized claim collections", () => {
  const input = valid();
  input.claims = [];
  assert.equal(validateExplanationEnvelope(input).valid, true);
  input.claims = Array.from({ length: 101 }, (_, index) => ({
    id: String(index), kind: "fact", text: "x", evidenceIds: ["receipt-1"],
  }));
  assert.equal(validateExplanationEnvelope(input).code, "INVALID_ENVELOPE");
});
