'use strict';

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;
const CLAIM_KINDS = new Set(['fact', 'inference', 'hypothesis']);
function fail(code) { const error = new Error(code); error.code = code; throw error; }
function exactKeys(value, expected, code) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(code);
  const actual = Object.keys(value).sort(), wanted = [...expected].sort();
  if (actual.length !== wanted.length || actual.some((key, i) => key !== wanted[i])) fail(code);
}
function validId(value) { return typeof value === 'string' && ID.test(value); }

// Structural traceability only; semantic entailment is a separate mandatory gate.
function validateClaimEvidence({ claims, authorizedEvidence, authorizationReceipt }) {
  exactKeys({ claims, authorizedEvidence, authorizationReceipt }, ['claims', 'authorizedEvidence', 'authorizationReceipt'], 'INVALID_CLAIM_INPUT');
  if (!Array.isArray(claims) || claims.length === 0 || claims.length > 128 || !Array.isArray(authorizedEvidence) || authorizedEvidence.length === 0 || !authorizationReceipt || typeof authorizationReceipt !== 'object' || Array.isArray(authorizationReceipt)) fail('INVALID_CLAIM_INPUT');
  exactKeys(authorizationReceipt, ['progressRevision', 'evidenceIds'], 'INVALID_AUTHORIZATION_RECEIPT');
  if (!Number.isSafeInteger(authorizationReceipt.progressRevision) || authorizationReceipt.progressRevision < 0 || !Array.isArray(authorizationReceipt.evidenceIds)) fail('INVALID_AUTHORIZATION_RECEIPT');
  const evidenceIds = new Set();
  for (const evidence of authorizedEvidence) {
    if (!evidence || typeof evidence !== 'object' || !validId(evidence.evidenceId) || evidenceIds.has(evidence.evidenceId)) fail('INVALID_AUTHORIZED_EVIDENCE');
    evidenceIds.add(evidence.evidenceId);
  }
  const receiptIds = authorizationReceipt.evidenceIds;
  if (receiptIds.length !== evidenceIds.size || receiptIds.some(id => !validId(id) || !evidenceIds.has(id)) || new Set(receiptIds).size !== receiptIds.length) fail('AUTHORIZATION_RECEIPT_MISMATCH');
  const claimIds = new Set();
  const normalized = claims.map(claim => {
    exactKeys(claim, ['claimId', 'text', 'kind', 'evidenceIds'], 'INVALID_CLAIM');
    if (!validId(claim.claimId) || claimIds.has(claim.claimId) || typeof claim.text !== 'string' || !claim.text.trim() || claim.text.length > 4000 || !CLAIM_KINDS.has(claim.kind) || !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0 || claim.evidenceIds.length > 32) fail('INVALID_CLAIM');
    claimIds.add(claim.claimId);
    if (new Set(claim.evidenceIds).size !== claim.evidenceIds.length || claim.evidenceIds.some(id => !validId(id) || !evidenceIds.has(id))) fail('CLAIM_REFERENCES_UNAUTHORIZED_EVIDENCE');
    if (claim.kind === 'inference' && claim.evidenceIds.length < 2) fail('INFERENCE_REQUIRES_MULTIPLE_EVIDENCE');
    return Object.freeze({ claimId: claim.claimId, text: claim.text, kind: claim.kind, evidenceIds: Object.freeze([...claim.evidenceIds]) });
  });
  return Object.freeze({ progressRevision: authorizationReceipt.progressRevision, claims: Object.freeze(normalized) });
}
module.exports = { validateClaimEvidence };
