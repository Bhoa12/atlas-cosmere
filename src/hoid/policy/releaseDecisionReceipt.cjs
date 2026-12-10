'use strict';

const RECEIPT_KEYS = ['schemaVersion', 'invocationId', 'workId', 'editionId', 'manifestDigest', 'progressRevision', 'evidence', 'claims', 'spoilerAssessment', 'finalProgressRevision', 'answerDigest'];
const EVIDENCE_KEYS = ['id', 'workId', 'editionId', 'chapterOrdinal', 'locatorVerified', 'authorized', 'sourceDigest'];
const CLAIM_KEYS = ['id', 'evidenceIds'];
const SPOILER_KEYS = ['status', 'policyVersion', 'checkedEvidenceIds', 'checkedClaimIds'];

function ownDataObject(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const actual = Reflect.ownKeys(value);
  if (actual.some((key) => typeof key !== 'string') || actual.length !== keys.length) return false;
  return keys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value');
  }) && actual.every((key) => keys.includes(key));
}

function data(value, key) {
  return Object.getOwnPropertyDescriptor(value, key).value;
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function uniqueStrings(values) {
  return Array.isArray(values) && values.length > 0 &&
    values.every(nonEmptyString) && new Set(values).size === values.length;
}

/**
 * Validates the final, provider-neutral release receipt.
 * It contains digests and identifiers only; never include answer or book text.
 */
function validateReleaseDecisionReceipt(receipt) {
  try {
    if (!ownDataObject(receipt, RECEIPT_KEYS)) return { ok: false, reason: 'invalid_receipt_shape' };
    const get = (key) => data(receipt, key);
    if (get('schemaVersion') !== 1) return { ok: false, reason: 'unsupported_schema' };
    for (const key of ['invocationId', 'workId', 'editionId', 'manifestDigest', 'answerDigest']) {
      if (!nonEmptyString(get(key))) return { ok: false, reason: 'missing_' + key };
    }
    const progressRevision = get('progressRevision');
    const finalProgressRevision = get('finalProgressRevision');
    if (!Number.isSafeInteger(progressRevision) || progressRevision < 0 ||
        !Number.isSafeInteger(finalProgressRevision) || finalProgressRevision !== progressRevision) {
      return { ok: false, reason: 'progress_changed_or_invalid' };
    }

    const evidence = get('evidence');
    if (!Array.isArray(evidence) || evidence.length === 0) return { ok: false, reason: 'no_evidence' };
    const evidenceById = new Map();
    for (const item of evidence) {
      if (!ownDataObject(item, EVIDENCE_KEYS)) return { ok: false, reason: 'invalid_evidence_shape' };
      const e = Object.fromEntries(EVIDENCE_KEYS.map((key) => [key, data(item, key)]));
      if (!nonEmptyString(e.id) || evidenceById.has(e.id) ||
          e.workId !== get('workId') || e.editionId !== get('editionId') ||
          !Number.isSafeInteger(e.chapterOrdinal) || e.chapterOrdinal < 0 ||
          e.locatorVerified !== true || e.authorized !== true || !nonEmptyString(e.sourceDigest)) {
        return { ok: false, reason: 'unauthorized_or_unverified_evidence' };
      }
      evidenceById.set(e.id, e);
    }

    const claims = get('claims');
    if (!Array.isArray(claims) || claims.length === 0) return { ok: false, reason: 'no_claims' };
    const claimIds = [];
    const referencedEvidence = new Set();
    for (const claim of claims) {
      if (!ownDataObject(claim, CLAIM_KEYS)) return { ok: false, reason: 'invalid_claim_shape' };
      const id = data(claim, 'id');
      const ids = data(claim, 'evidenceIds');
      if (!nonEmptyString(id) || claimIds.includes(id) || !uniqueStrings(ids)) return { ok: false, reason: 'invalid_claim_binding' };
      claimIds.push(id);
      for (const evidenceId of ids) {
        if (!evidenceById.has(evidenceId)) return { ok: false, reason: 'claim_references_unknown_evidence' };
        referencedEvidence.add(evidenceId);
      }
    }
    if (referencedEvidence.size !== evidenceById.size) return { ok: false, reason: 'unbound_evidence' };

    const assessment = get('spoilerAssessment');
    if (!ownDataObject(assessment, SPOILER_KEYS)) return { ok: false, reason: 'invalid_spoiler_assessment' };
    if (data(assessment, 'status') !== 'clear' || !nonEmptyString(data(assessment, 'policyVersion'))) {
      return { ok: false, reason: 'spoiler_review_not_clear' };
    }
    const checkedEvidenceIds = data(assessment, 'checkedEvidenceIds');
    const checkedClaimIds = data(assessment, 'checkedClaimIds');
    if (!uniqueStrings(checkedEvidenceIds) || !uniqueStrings(checkedClaimIds) ||
        checkedEvidenceIds.length !== evidenceById.size ||
        checkedEvidenceIds.some((id) => !evidenceById.has(id)) ||
        checkedClaimIds.length !== claimIds.length ||
        checkedClaimIds.some((id) => !claimIds.includes(id))) {
      return { ok: false, reason: 'incomplete_spoiler_review' };
    }
    return { ok: true, reason: 'release_authorized', receipt: {
      invocationId: get('invocationId'),
      workId: get('workId'),
      editionId: get('editionId'),
      progressRevision,
      evidenceCount: evidenceById.size,
      claimCount: claimIds.length,
      answerDigest: get('answerDigest')
    } };
  } catch {
    return { ok: false, reason: 'receipt_inspection_failed' };
  }
}

module.exports = { validateReleaseDecisionReceipt };
