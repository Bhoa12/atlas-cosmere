const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;

function fail(code) {
  return Object.freeze({ ok: false, code });
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validates the shape and internal consistency of a server-authorized evidence
 * bundle before claims can be rendered. This is a contract gate, not a
 * cryptographic verifier: callers must obtain authorization receipts from a
 * trusted server-side port and verify their signature there.
 *
 * Raw copyrighted passages are deliberately not accepted by this contract.
 */
export function validateEvidenceBundle(bundle, expected) {
  if (!isRecord(bundle) || !isRecord(expected)) return fail("INVALID_INPUT");
  if (!ID.test(expected.readerId ?? "") || !ID.test(expected.workId ?? "") ||
      !ID.test(expected.editionId ?? "") || !Number.isSafeInteger(expected.progressRevision) ||
      expected.progressRevision < 0) return fail("INVALID_EXPECTED_CONTEXT");

  if (bundle.readerId !== expected.readerId ||
      bundle.workId !== expected.workId ||
      bundle.editionId !== expected.editionId ||
      bundle.progressRevision !== expected.progressRevision) return fail("CONTEXT_MISMATCH");

  if (!Array.isArray(bundle.evidence) || bundle.evidence.length === 0 ||
      !Array.isArray(bundle.claims) || bundle.claims.length === 0) return fail("EMPTY_BUNDLE");

  const evidenceIds = new Set();
  for (const item of bundle.evidence) {
    if (!isRecord(item) || !ID.test(item.id ?? "") ||
        !ID.test(item.sourceId ?? "") || !ID.test(item.workId ?? "") ||
        !ID.test(item.editionId ?? "") || !SHA256.test(item.sourceDigest ?? "") ||
        !Number.isSafeInteger(item.chapterOrdinal) || item.chapterOrdinal < 1 ||
        item.workId !== expected.workId || item.editionId !== expected.editionId ||
        item.authorization !== "allow" || item.reviewStatus !== "approved") {
      return fail("INVALID_OR_UNAUTHORIZED_EVIDENCE");
    }
    if (evidenceIds.has(item.id)) return fail("DUPLICATE_EVIDENCE_ID");
    evidenceIds.add(item.id);
  }

  const claimIds = new Set();
  for (const claim of bundle.claims) {
    if (!isRecord(claim) || !ID.test(claim.id ?? "") ||
        typeof claim.text !== "string" || claim.text.trim().length === 0 ||
        !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0) {
      return fail("INVALID_CLAIM");
    }
    if (claimIds.has(claim.id)) return fail("DUPLICATE_CLAIM_ID");
    claimIds.add(claim.id);
    const refs = new Set();
    for (const ref of claim.evidenceIds) {
      if (typeof ref !== "string" || !evidenceIds.has(ref)) return fail("UNRESOLVED_CLAIM_REFERENCE");
      if (refs.has(ref)) return fail("DUPLICATE_CLAIM_REFERENCE");
      refs.add(ref);
    }
  }

  return Object.freeze({
    ok: true,
    readerId: expected.readerId,
    workId: expected.workId,
    editionId: expected.editionId,
    progressRevision: expected.progressRevision,
    evidenceCount: evidenceIds.size,
    claimCount: claimIds.size
  });
}
