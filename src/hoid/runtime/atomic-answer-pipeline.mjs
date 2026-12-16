import { authorizeClaimEvidenceInput } from "../security/claim-evidence-input-boundary.mjs";
import { readEvidencePayload } from "./evidence-payload-boundary.mjs";

const deny = (code) => ({ status: "abstained", code });
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function validId(value) {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
}

/**
 * Provider-neutral orchestration. All ports are server-side trust boundaries.
 * publishIfProgressUnchanged MUST compare the revision and persist atomically.
 * The pipeline stores metadata only; evidence payloads remain in the private
 * retrieval adapter and are released to the provider only after authorization.
 */
export async function runAtomicHoidAnswer({ principalId, question, ports }) {
  if (!validId(principalId) || typeof question !== "string" ||
      question.trim().length === 0 || question.length > 12000 || !isRecord(ports)) {
    return deny("INVALID_REQUEST");
  }

  const required = [
    "getAuthenticatedProgress",
    "retrieveCandidates",
    "generateDraft",
    "validateDraft",
    "publishIfProgressUnchanged",
  ];
  if (!required.every((name) => typeof ports[name] === "function")) {
    return deny("MISSING_RUNTIME_PORT");
  }

  try {
    const snapshot = await ports.getAuthenticatedProgress({ principalId });
    if (!isRecord(snapshot) || !validId(snapshot.revision) || !isRecord(snapshot.byWork)) {
      return deny("UNTRUSTED_PROGRESS_SNAPSHOT");
    }

    const candidates = await ports.retrieveCandidates({ question, principalId });
    if (!isRecord(candidates) || !isRecord(candidates.authorizationInput) ||
        !isRecord(candidates.evidencePayloadById)) {
      return deny("INVALID_RETRIEVAL_RESULT");
    }

    const authorization = authorizeClaimEvidenceInput({
      claims: candidates.authorizationInput.claims,
      evidenceRecords: candidates.authorizationInput.evidenceRecords,
      progress: { byWork: snapshot.byWork },
    });
    if (!authorization.allowed) return deny("EVIDENCE_NOT_AUTHORIZED");

    const allowedEvidenceIds = new Set(
      authorization.receipts.flatMap((receipt) => receipt.evidenceIds),
    );
    const evidence = Object.create(null);
    for (const id of allowedEvidenceIds) {
      const payload = readEvidencePayload(candidates.evidencePayloadById, id);
      if (!payload.ok) return deny("INVALID_EVIDENCE_PAYLOAD_BOUNDARY");
      evidence[id] = payload.value;
    }

    // The provider receives only evidence whose identifiers passed the gate.
    const draft = await ports.generateDraft({
      question,
      authorizedClaims: authorization.receipts,
      authorizedEvidence: evidence,
    });
    if (!isRecord(draft) || typeof draft.answer !== "string" ||
        draft.answer.trim().length === 0 || !Array.isArray(draft.claims)) {
      return deny("INVALID_PROVIDER_DRAFT");
    }

    const semantic = await ports.validateDraft({
      draft,
      authorizedReceipts: authorization.receipts,
    });
    if (!isRecord(semantic) || semantic.allowed !== true) {
      return deny("DRAFT_VALIDATION_FAILED");
    }

    const publication = await ports.publishIfProgressUnchanged({
      principalId,
      expectedRevision: snapshot.revision,
      answer: draft.answer,
      claims: draft.claims,
    });
    if (!isRecord(publication) || publication.published !== true) {
      return deny("PROGRESS_CHANGED_OR_PUBLICATION_REJECTED");
    }

    return {
      status: "published",
      code: "ANSWER_PUBLISHED",
      answerId: validId(publication.answerId) ? publication.answerId : null,
    };
  } catch {
    // Never fall back to unfiltered generation or expose internal exception data.
    return deny("RUNTIME_FAILURE");
  }
}
