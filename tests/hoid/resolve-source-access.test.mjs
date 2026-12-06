import test from "node:test";
import assert from "node:assert/strict";
import { resolveSourceAccess } from "../../src/hoid/catalog/resolveSourceAccess.mjs";

const work = { id: "cosmere-01" };
const record = {
  status: "available", workId: "cosmere-01", sourceId: "private-source-1",
  editionId: "edition-1", manifestRevision: "rev-1", verificationId: "check-1"
};
const verified = () => true;

test("catalog membership alone does not grant access", () => {
  assert.equal(resolveSourceAccess({ work, accessRecord: null, verifyAccessRecord: verified }).ok, false);
});

test("accepts a verified matching availability record", () => {
  assert.deepEqual(resolveSourceAccess({ work, accessRecord: record, verifyAccessRecord: verified }), {
    ok: true, workId: "cosmere-01", sourceId: "private-source-1",
    editionId: "edition-1", manifestRevision: "rev-1", verificationId: "check-1"
  });
});

test("denies records not explicitly available", () => {
  assert.equal(resolveSourceAccess({ work, accessRecord: { ...record, status: "metadata-only" }, verifyAccessRecord: verified }).reason,
    "source-unavailable-or-mismatched");
});

test("denies a record for another catalog work", () => {
  assert.equal(resolveSourceAccess({ work, accessRecord: { ...record, workId: "cosmere-02" }, verifyAccessRecord: verified }).ok, false);
});

test("denies unverified records", () => {
  assert.equal(resolveSourceAccess({ work, accessRecord: record, verifyAccessRecord: () => false }).reason,
    "access-record-unverified");
});

test("fails closed when the verifier throws", () => {
  assert.equal(resolveSourceAccess({ work, accessRecord: record, verifyAccessRecord: () => { throw Error("offline"); } }).reason,
    "verification-error");
});
