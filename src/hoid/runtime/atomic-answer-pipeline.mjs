import { authorizeClaimEvidenceInput } from "../security/claim-evidence-input-boundary.mjs";

const deny = (code) => ({ status: "abstained", code });
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function ownDataRecord(value, allowedKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== allowedKeys.length || keys.some(k => typeof k !== "string" || !allowedKeys.includes(k))) return null;
  const copy = Object.create(null);
  for (const key of allowedKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    copy[key] = descriptor.value;
  }
  return copy;
}

function validId(value) {
  return typeof value === "string" && ID.test(value);
}

/**
 * Provider-neutral orchestration. The caller supplies only an opaque server-session
 * handle; the authentication port resolves the principal from a verified session.
 * All ports are server-side trust boundaries. Publication must compare the exact
 * progress revision and persist in one transaction.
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

    const principal = await ports.authenticateSession({ sessionHandle: request.sessionHandle });
    if (!principal || !validId(principal.principalId))
      return deny("UNAUTHENTICATED_SESSION");
    const principalId = principal.principalId;

    const snapshot = await ports.getAuthenticatedProgress({ principalId });
    const progress = ownDataRecord(snapshot, ["revision", "byWork"]);
    if (!progress || !validId(progress.revision) || !progress.byWork ||
        typeof progress.byWork !== "object" || Array.isArray(progress.byWork))
      return deny("UNTRUSTED_PROGRESS_SNAPSHOT");

    const candidates = await ports.retrieveCandidates({ question: request.question, principalId });
    const retrieval = ownDataRecord(candidates, ["authorizationInput", "evidencePayloadById"]);
    if (!retrieval || !retrieval.authorizationInput ||
        typeof retrieval.authorizationInput !== "object" ||
        !retrieval.evidencePayloadById || typeof retrieval.evidencePayloadById !== "object" ||
        Array.isArray(retrieval.evidencePayloadById))
      return deny("INVALID_RETRIEVAL_RESULT");

    const authorization = authorizeClaimEvidenceInput({
      claims: retrieval.authorizationInput.claims,
      evidenceRecords: retrieval.authorizationInput.evidenceRecords,
      progress: { byWork: progress.byWork },
    });
    if (!authorization.allowed) return deny("EVIDENCE_NOT_AUTHORIZED");

    const allowedEvidenceIds = new Set(
      authorization.receipts.flatMap(receipt => receipt.evidenceIds),
    );
    const evidence = Object.create(null);
    for (const id of allowedEvidenceIds) {
      const descriptor = Object.getOwnPropertyDescriptor(retrieval.evidencePayloadById, id);
      if (!descriptor || !("value" in descriptor))
        return deny("AUTHORIZED_EVIDENCE_PAYLOAD_MISSING");
      evidence[id] = descriptor.value;
    }

    const draft = await ports.generateDraft({
      question: request.question,
      authorizedClaims: authorization.receipts,
      authorizedEvidence: Object.freeze(evidence),
    });
    if (!draft || typeof draft !== "object" || Array.isArray(draft) ||
        typeof draft.answer !== "string" || draft.answer.trim().length === 0 ||
        !Array.isArray(draft.claims)) return deny("INVALID_PROVIDER_DRAFT");

    const semantic = await ports.validateDraft({
      draft,
      authorizedReceipts: authorization.receipts,
    });
    if (!semantic || semantic.allowed !== true) return deny("DRAFT_VALIDATION_FAILED");

    const publication = await ports.publishIfProgressUnchanged({
      principalId,
      expectedRevision: progress.revision,
      answer: draft.answer,
      claims: draft.claims,
    });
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
