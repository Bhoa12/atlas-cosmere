import test from "node:test";
import assert from "node:assert/strict";
import { validateClaimEnvelope } from "./claim-envelope-hardening.mjs";
const valid = () => ({ claims: [{ classification: "confirmed",
  evidence: [{ sourceId: "epub-a", bookId: "work-a", chapterIndex: 4 }] }] });
test("accepts dense data-only claims", () => assert.deepEqual(validateClaimEnvelope(valid()),
  { allowed: true, code: "ENVELOPE_VALID", claimCount: 1 }));
test("rejects sparse claim arrays", () => assert.equal(
  validateClaimEnvelope({ claims: new Array(1) }).code, "INVALID_CLAIM_RECORD"));
test("rejects sparse evidence arrays", () => {
  const input = valid(); input.claims[0].evidence = new Array(1);
  assert.equal(validateClaimEnvelope(input).code, "INVALID_EVIDENCE_RECORD");
});
test("does not invoke accessor-backed fields", () => {
  let invoked = false; const claim = { evidence: [{ sourceId: "s", bookId: "w", chapterIndex: 0 }] };
  Object.defineProperty(claim, "classification", { enumerable: true,
    get() { invoked = true; throw new Error("must not run"); } });
  assert.equal(validateClaimEnvelope({ claims: [claim] }).allowed, false);
  assert.equal(invoked, false);
});
test("unknown claims cannot carry evidence", () => assert.equal(validateClaimEnvelope({ claims: [{
  classification: "unknown", evidence: [{ sourceId: "s", bookId: "w", chapterIndex: 0 }] }]
}).code, "UNKNOWN_HAS_EVIDENCE"));
test("rejects invalid chapter indexes", () => {
  const input = valid(); input.claims[0].evidence[0].chapterIndex = -1;
  assert.equal(validateClaimEnvelope(input).code, "INVALID_EVIDENCE_LOCATOR");
});
test("rejects non-plain claim records", () => {
  const claim = Object.assign(Object.create({ inherited: true }), { classification: "unknown" });
  assert.equal(validateClaimEnvelope({ claims: [claim] }).code, "INVALID_CLAIM_RECORD");
});
test("fails closed on throwing Proxy reflection traps", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("blocked"); } });
  assert.equal(validateClaimEnvelope(hostile).code, "UNSAFE_INPUT");
});

test("snapshots proxied arrays without invoking indexed get traps", () => {
  let indexedRead = false;
  const claims = new Proxy(valid().claims, {
    get(target, key, receiver) {
      if (key === "0") indexedRead = true;
      return Reflect.get(target, key, receiver);
    },
  });
  assert.equal(validateClaimEnvelope({ claims }).allowed, true);
  assert.equal(indexedRead, false);
});
