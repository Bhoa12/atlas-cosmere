import { authorizeClaimEvidenceInput } from "../security/claim-evidence-input-boundary.mjs";

const deny = (code) => ({ status: "abstained", code });
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function ownDataRecord(value, requiredKeys, allowedKeys = requiredKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some(k => typeof k !== "string" || !allowedKeys.includes(k)) ||
      requiredKeys.some(k => !keys.includes(k))) return null;
  const copy = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    copy[key] = descriptor.value;
  }
  return copy;
}

function ownDataMap(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const copy = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    copy[key] = descriptor.value;
  }
  return copy;
}

function validId(value) {
  return typeof value === "string" && ID.test(value);
}
function denseDataArray(value, maxLength) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
  const length = value.length;
  if (!Number.isSafeInteger(length) || length < 1 || length > maxLength) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== length + 1 || keys.some(k =>
    k !== "length" && !(typeof k === "string" && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < length)
  )) return null;
  const result = [];
  for (let i = 0; i < length; i += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    result.push(descriptor.value);
  }
  return result;
}

function draftClaimsMatchReceipts(rawClaims, receipts) {
  const claims = denseDataArray(rawClaims, 500);
  if (!claims || !Array.isArray(receipts) || claims.length !== receipts.length) return false;
  const receiptById = new Map();
  for (const receipt of receipts) {
    if (!receipt || typeof receipt.claimId !== "string" || receiptById.has(receipt.claimId) ||
        !Array.isArray(receipt.evidenceIds) || receipt.evidenceIds.length === 0) return false;
    receiptById.set(receipt.claimId, receipt.evidenceIds);
  }
  const seen = new Set();
  for (const raw of claims) {
    const claim = ownDataRecord(raw, ["id", "evidenceIds"]);
    if (!claim || !validId(claim.id) || seen.has(claim.id)) return false;
    const expected = receiptById.get(claim.id);
    const actual = denseDataArray(claim.evidenceIds, 500);
    if (!expected || !actual || actual.length !== expected.length) return false;
    if (actual.some(id => typeof id !== "string" || !expected.includes(id)) ||
        expected.some(id => !actual.includes(id))) return false;
    seen.add(claim.id);
  }
  return seen.size === receiptById.size;
}

/**
 * Provider-neutral orchestration. Adapter outputs are treated as untrusted data:
 * every record crossing an async port boundary is snapshotted from own data
 * properties before any nested field is read. Production adapters remain trusted
 * for authentication, semantic entailment, evidence completeness and transactions.
 */
export async function runAtomicHoidAnswer(args) {
  try {
    const request = ownDataRecord(args, ["sessionHandle", "question", "ports"]);
    if (!request || typeof request.sessionHandle !== "string" ||
        request.sessionHandle.length === 0 || request.sessionHandle.length > 4096 ||
        typeof request.question !== "string" || request.question.trim().length === 0 ||
        request.question.length > 12000) return deny("INVALID_REQUEST");

    const names = [
      "authenticateSession",
      "getAuthenticatedProgress",
      "retrieveCandidates",
      "generateDraft",
      "validateDraft",
      "publishIfProgressUnchanged",
    ];
    const ports = ownDataRecord(request.ports, names);
    if (!ports || names.some(name => typeof ports[name] !== "function"))
      return deny("MISSING_RUNTIME_PORT");

    const principalRaw = await ports.authenticateSession({ sessionHandle: request.sessionHandle });
    const principal = ownDataRecord(principalRaw, ["principalId"]);
    if (!principal || !validId(principal.principalId))
      return deny("UNAUTHENTICATED_SESSION");
    const principalId = principal.principalId;

    const progressRaw = await ports.getAuthenticatedProgress({ principalId });
    const progressRecord = ownDataRecord(progressRaw, ["revision", "byWork"]);
    const byWork = progressRecord && ownDataMap(progressRecord.byWork);
    if (!progressRecord || !validId(progressRecord.revision) || !byWork)
      return deny("UNTRUSTED_PROGRESS_SNAPSHOT");
    const progress = { revision: progressRecord.revision, byWork };

    const candidatesRaw = await ports.retrieveCandidates({ question: request.question, principalId });
    const retrieval = ownDataRecord(candidatesRaw, ["authorizationInput", "evidencePayloadById"]);
    const authorizationInput = retrieval &&
      ownDataRecord(retrieval.authorizationInput, ["claims", "evidenceRecords"]);
    const payloadMap = retrieval && ownDataMap(retrieval.evidencePayloadById);
    if (!retrieval || !authorizationInput || !payloadMap)
      return deny("INVALID_RETRIEVAL_RESULT");

    const authorization = authorizeClaimEvidenceInput({
      claims: authorizationInput.claims,
      evidenceRecords: authorizationInput.evidenceRecords,
      progress: { byWork },
    });
    if (!authorization.allowed) return deny("EVIDENCE_NOT_AUTHORIZED");

    const allowedEvidenceIds = new Set(
      authorization.receipts.flatMap(receipt => receipt.evidenceIds),
    );
    const evidence = Object.create(null);
    for (const id of allowedEvidenceIds) {
      if (!Object.hasOwn(payloadMap, id)) return deny("AUTHORIZED_EVIDENCE_PAYLOAD_MISSING");
      const handle = ownDataRecord(payloadMap[id], ["opaqueHandle"]);
      if (!handle || typeof handle.opaqueHandle !== "string" ||
          handle.opaqueHandle.length === 0 || handle.opaqueHandle.length > 4096)
        return deny("INVALID_AUTHORIZED_EVIDENCE_HANDLE");
      evidence[id] = Object.freeze({ opaqueHandle: handle.opaqueHandle });
    }

    const draftRaw = await ports.generateDraft({
      question: request.question,
      authorizedClaims: authorization.receipts,
      authorizedEvidence: Object.freeze(evidence),
    });
    const draft = ownDataRecord(draftRaw, ["answer", "claims"]);
    if (!draft || typeof draft.answer !== "string" || draft.answer.trim().length === 0 ||
        !Array.isArray(draft.claims)) return deny("INVALID_PROVIDER_DRAFT");
    if (!draftClaimsMatchReceipts(draft.claims, authorization.receipts))
      return deny("DRAFT_CLAIM_BINDING_FAILED");

    const semanticRaw = await ports.validateDraft({
      draft,
      authorizedReceipts: authorization.receipts,
    });
    const semantic = ownDataRecord(semanticRaw, ["allowed"]);
    if (!semantic || semantic.allowed !== true) return deny("DRAFT_VALIDATION_FAILED");

    const publicationRaw = await ports.publishIfProgressUnchanged({
      principalId,
      expectedRevision: progress.revision,
      answer: draft.answer,
      claims: authorization.receipts,
    });
    const publication = ownDataRecord(publicationRaw, ["published"], ["published", "answerId"]);
    if (!publication || publication.published !== true)
      return deny("PROGRESS_CHANGED_OR_PUBLICATION_REJECTED");

    return {
      status: "published",
      code: "ANSWER_PUBLISHED",
      answerId: validId(publication.answerId) ? publication.answerId : null,
    };
  } catch {
    return deny("RUNTIME_FAILURE");
  }
}
