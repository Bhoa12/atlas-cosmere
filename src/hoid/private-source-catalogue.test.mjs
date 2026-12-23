import test from "node:test";
import assert from "node:assert/strict";
import {
  PRIVATE_SOURCE_CATALOGUE,
  PRIVATE_COSMERE_CATALOGUE,
  PRIVATE_ROSHAR_CATALOGUE,
  validatePrivateCatalogue
} from "./private-source-catalogue.mjs";

test("declares exactly the supplied 17 Cosmere and 7 Roshar works", () => {
  assert.equal(PRIVATE_COSMERE_CATALOGUE.length, 17);
  assert.equal(PRIVATE_ROSHAR_CATALOGUE.length, 7);
  assert.equal(validatePrivateCatalogue().valid, true);
  assert.equal(PRIVATE_SOURCE_CATALOGUE.length, 24);
});

test("does not promote declarations into verified narrative sources", () => {
  for (const entry of PRIVATE_SOURCE_CATALOGUE) {
    assert.equal(entry.status, "declared_not_ingested");
    assert.equal(entry.narrativeEvidenceEnabled, false);
  }
});

test("rejects duplicate IDs and invalid evidence promotion", () => {
  const duplicate = [...PRIVATE_SOURCE_CATALOGUE, PRIVATE_SOURCE_CATALOGUE[0]];
  assert.deepEqual(validatePrivateCatalogue(duplicate), {
    valid: false, reason: "CATALOGUE_COUNT_MISMATCH"
  });
  const promoted = PRIVATE_SOURCE_CATALOGUE.map((entry, index) =>
    index === 0 ? { ...entry, narrativeEvidenceEnabled: true } : entry
  );
  assert.equal(validatePrivateCatalogue(promoted).valid, false);
});
