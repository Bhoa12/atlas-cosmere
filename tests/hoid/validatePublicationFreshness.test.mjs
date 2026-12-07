import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicationFreshness } from "../../src/hoid/security/validatePublicationFreshness.mjs";

test("allows publication only when progress revision is unchanged", () => {
  assert.deepEqual(validatePublicationFreshness({
    authorizedEvidence: [{ id: "synthetic-evidence" }],
    authorizedProgressRevision: "rev-7",
    currentProgressRevision: "rev-7",
  }), { publishable: true, reason: "fresh" });
});

test("rejects stale authorization after progress changes", () => {
  assert.deepEqual(validatePublicationFreshness({
    authorizedEvidence: [{ id: "synthetic-evidence" }],
    authorizedProgressRevision: "rev-7",
    currentProgressRevision: "rev-8",
  }), { publishable: false, reason: "progress_changed" });
});

test("fails closed when revision tokens or evidence are missing", () => {
  assert.equal(validatePublicationFreshness({
    authorizedEvidence: [],
    currentProgressRevision: "rev-1",
  }).publishable, false);
  assert.equal(validatePublicationFreshness({
    authorizedEvidence: [,,],
    authorizedProgressRevision: "rev-1",
    currentProgressRevision: "rev-1",
  }).publishable, false);
});

test("rejects empty evidence even when progress is fresh", () => {
  assert.deepEqual(validatePublicationFreshness({
    authorizedEvidence: [],
    authorizedProgressRevision: "rev-7",
    currentProgressRevision: "rev-7",
  }), { publishable: false, reason: "invalid_evidence" });
});

test("contains hostile inspection errors", () => {
  const evidence = new Proxy([], { getOwnPropertyDescriptor() { throw new Error("blocked"); } });
  assert.deepEqual(validatePublicationFreshness({
    authorizedEvidence: evidence,
    authorizedProgressRevision: "rev-1",
    currentProgressRevision: "rev-1",
  }), { publishable: false, reason: "inspection_failed" });
});
