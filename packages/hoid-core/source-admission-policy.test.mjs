import test from "node:test";
import assert from "node:assert/strict";
import {
  CATALOG_REVISION,
  PRIVATE_WORK_CATALOG,
  evaluateSourceAdmission
} from "./source-admission-policy.mjs";

const validSource = {
  workId: "mistborn-final-empire",
  scope: "single_work",
  provenanceStatus: "metadata_verified",
  catalogRevision: CATALOG_REVISION,
  containsNarrativePayload: false
};

test("catalog contains the declared private bibliography metadata", () => {
  assert.equal(Object.keys(PRIVATE_WORK_CATALOG).length, 24);
  assert.equal(PRIVATE_WORK_CATALOG["mistborn-final-empire"], "El Imperio Final");
  assert.equal(PRIVATE_WORK_CATALOG["stormlight-5"], "El Archivo de las Tormentas — novela 5");
});

test("admits verified metadata for an exact catalogued work", () => {
  assert.deepEqual(evaluateSourceAdmission(validSource), {
    admitted: true,
    workId: "mistborn-final-empire",
    catalogRevision: CATALOG_REVISION,
    admissionBasis: "bibliographic_metadata_only"
  });
});

test("rejects works outside the private catalogue", () => {
  const result = evaluateSourceAdmission({ ...validSource, workId: "the-fires-of-december" });
  assert.equal(result.admitted, false);
  assert.equal(result.reason, "work_not_in_private_catalog");
});

test("rejects cross-work and unknown scopes", () => {
  for (const scope of ["cross_work", "cosmere_global", "unknown", null]) {
    assert.equal(evaluateSourceAdmission({ ...validSource, scope }).admitted, false);
  }
});

test("rejects unverified provenance and stale catalog revisions", () => {
  assert.equal(evaluateSourceAdmission({ ...validSource, provenanceStatus: "unverified" }).admitted, false);
  assert.equal(evaluateSourceAdmission({ ...validSource, catalogRevision: "old" }).admitted, false);
});

test("rejects narrative payloads; metadata admission is not text ingestion", () => {
  assert.equal(evaluateSourceAdmission({ ...validSource, containsNarrativePayload: true }).admitted, false);
  assert.equal(evaluateSourceAdmission({ ...validSource, containsNarrativePayload: undefined }).admitted, false);
});

test("rejects extra string fields, symbol keys, and non-enumerable fields", () => {
  assert.equal(evaluateSourceAdmission({ ...validSource, chapterText: "must not enter" }).reason, "invalid_source_record");
  const symbolField = { ...validSource, [Symbol("hidden")]: "unexpected" };
  assert.equal(evaluateSourceAdmission(symbolField).reason, "invalid_source_record");
  const hiddenField = { ...validSource };
  Object.defineProperty(hiddenField, "hidden", { value: true, enumerable: false });
  assert.equal(evaluateSourceAdmission(hiddenField).reason, "invalid_source_record");
});

test("rejects accessors without executing their getters", () => {
  let getterCalled = false;
  const accessorRecord = { ...validSource };
  Object.defineProperty(accessorRecord, "workId", {
    enumerable: true,
    get() { getterCalled = true; return "mistborn-final-empire"; }
  });
  assert.equal(evaluateSourceAdmission(accessorRecord).reason, "invalid_source_record");
  assert.equal(getterCalled, false);
});

test("malformed and hostile objects fail closed", () => {
  assert.equal(evaluateSourceAdmission(null).admitted, false);
  assert.equal(evaluateSourceAdmission([]).admitted, false);
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  assert.equal(evaluateSourceAdmission(revoked.proxy).admitted, false);
});
