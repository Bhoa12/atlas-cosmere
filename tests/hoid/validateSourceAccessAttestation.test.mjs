import test from "node:test";
import assert from "node:assert/strict";
import { validateSourceAccessAttestation } from "../../src/hoid/catalog/validateSourceAccessAttestation.mjs";

const entry = { sourceId: "src-1", editionId: "ed-1" };
const good = { sourceId: "src-1", editionId: "ed-1", accessStatus: "available", unitMapStatus: "verified", checked: true };

test("accepts a matching metadata-only attestation", () => {
  assert.deepEqual(validateSourceAccessAttestation(entry, good), {
    valid: true, sourceId: "src-1", editionId: "ed-1",
    accessStatus: "available", unitMapStatus: "verified"
  });
});

test("rejects an attestation for a different source or edition", () => {
  assert.equal(validateSourceAccessAttestation(entry, { ...good, sourceId: "src-2" }).valid, false);
  assert.equal(validateSourceAccessAttestation(entry, { ...good, editionId: "ed-2" }).error, "attestation:edition_mismatch");
});

test("rejects unchecked or unsupported states", () => {
  assert.equal(validateSourceAccessAttestation(entry, { ...good, checked: false }).error, "attestation:not_checked");
  assert.equal(validateSourceAccessAttestation(entry, { ...good, accessStatus: "maybe" }).valid, false);
});

test("rejects unknown fields so passage text cannot cross this metadata boundary", () => {
  assert.equal(validateSourceAccessAttestation(entry, { ...good, passageText: "not allowed" }).error, "attestation:unknown_field");
});

test("contains hostile inspection failures", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(validateSourceAccessAttestation(entry, hostile).error, "attestation:inspection_failed");
});
